<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Consignor;
use App\Models\Product;
use App\Models\ProductBundle;
use App\Models\ProductPriceTier;
use App\Models\ProductUnitConversion;
use App\Models\StockMutation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    /**
     * Daftar Produk untuk Pemilik Toko (Termasuk HPP Modal, Kategori, Grosir, Bundle, Konsinyasi & Tempat Sampah)
     */
    public function index(Request $request): Response
    {
        $mapProduct = function ($prod) {
            $firstTier = $prod->priceTiers ? $prod->priceTiers->first() : null;

            return [
                'id' => $prod->id,
                'sku' => $prod->barcode ?? ('PRD-'.$prod->id),
                'barcode' => $prod->barcode,
                'name' => $prod->name,
                'category_id' => $prod->category_id,
                'category_name' => $prod->category ? $prod->category->name : 'Umum',
                'product_type' => $prod->product_type ?? 'REGULAR',
                'consignor_id' => $prod->consignor_id,
                'consignor_name' => $prod->consignor?->name,
                'consignor_split_price' => $prod->consignor_split_price !== null ? (int) $prod->consignor_split_price : null,
                'unit' => $prod->unit,
                'image_url' => $prod->image_url,
                'cost_price' => (int) $prod->cost_price,
                'selling_price' => (int) $prod->selling_price,
                'wholesale_price' => $firstTier ? (int) $firstTier->unit_price : null,
                'wholesale_min_qty' => $firstTier ? (float) $firstTier->min_quantity : null,
                'price_tiers' => $prod->priceTiers ? $prod->priceTiers->map(fn ($t) => [
                    'id' => $t->id,
                    'min_quantity' => (float) $t->min_quantity,
                    'unit_price' => (int) $t->unit_price,
                ])->values()->all() : [],
                'unit_conversions' => $prod->unitConversions ? $prod->unitConversions->map(fn ($c) => [
                    'id' => $c->id,
                    'unit_name' => $c->unit_name,
                    'multiplier' => (float) $c->multiplier,
                    'selling_price' => (int) $c->selling_price,
                    'barcode' => $c->barcode,
                ])->values()->all() : [],
                'bundle_items' => $prod->bundleComponents ? $prod->bundleComponents->map(fn ($b) => [
                    'id' => $b->id,
                    'item_product_id' => $b->item_product_id,
                    'item_name' => $b->itemProduct?->name ?? 'Produk',
                    'quantity' => (float) $b->quantity,
                ])->values()->all() : [],
                'current_stock' => (float) $prod->current_stock,
                'min_stock_alert' => (int) $prod->min_stock_alert,
                'expiry_date' => $prod->expiry_date ? $prod->expiry_date->toDateString() : null,
                'is_active' => (bool) $prod->is_active,
                'deleted_at' => $prod->deleted_at ? $prod->deleted_at->toIso8601String() : null,
            ];
        };

        $search = trim((string) $request->query('search', ''));
        $categoryId = $request->query('category_id');
        $productType = $request->query('product_type');

        $query = Product::with(['category', 'consignor', 'priceTiers', 'unitConversions', 'bundleComponents.itemProduct']);
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('barcode', 'like', "%{$search}%");
            });
        }
        if ($categoryId) {
            $query->where('category_id', $categoryId);
        }
        if ($productType && in_array($productType, ['REGULAR', 'CONSIGNMENT', 'BUNDLE'], true)) {
            $query->where('product_type', $productType);
        }

        $paginated = $query->orderBy('name')->paginate(25)->withQueryString();
        $products = collect($paginated->items())->map($mapProduct)->all();

        $trashedProducts = Product::onlyTrashed()
            ->with(['category', 'consignor', 'priceTiers', 'unitConversions', 'bundleComponents.itemProduct'])
            ->orderBy('name')
            ->get()
            ->map($mapProduct)
            ->all();

        $categories = Category::where('is_active', true)->orderBy('name')->get(['id', 'name']);
        $consignors = Consignor::where('is_active', true)->orderBy('name')->get(['id', 'name']);
        $componentProducts = Product::where('is_active', true)
            ->where('product_type', '!=', 'BUNDLE')
            ->orderBy('name')
            ->get(['id', 'name', 'unit', 'cost_price', 'selling_price']);

        return Inertia::render('Owner/Products/Index', [
            'products' => $products,
            'pagination' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'prev_page_url' => $paginated->previousPageUrl(),
                'next_page_url' => $paginated->nextPageUrl(),
            ],
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId,
                'product_type' => $productType,
            ],
            'trashed_products' => $trashedProducts,
            'categories' => $categories,
            'consignors' => $consignors,
            'component_products' => $componentProducts,
            'user_name' => $request->user()->name,
        ]);
    }

    /**
     * Riwayat Mutasi Stok per Produk (02.5)
     */
    public function mutations(Request $request, Product $product)
    {
        $mutations = StockMutation::with('creator')
            ->where('product_id', $product->id)
            ->latest('id')
            ->paginate(30)
            ->withQueryString();

        return response()->json([
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'unit' => $product->unit,
                'current_stock' => (float) $product->current_stock,
            ],
            'mutations' => $mutations,
        ]);
    }

    /**
     * Simpan Produk Baru
     */
    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'barcode' => 'nullable|string|max:255|unique:products,barcode',
            'category_id' => 'nullable|exists:categories,id',
            'product_type' => 'nullable|in:REGULAR,CONSIGNMENT,BUNDLE',
            'consignor_id' => 'nullable|exists:consignors,id',
            'consignor_split_price' => 'nullable|integer|min:0',
            'unit' => 'nullable|string|max:50',
            'selling_price' => 'required|integer|min:0',
            'cost_price' => 'nullable|integer|min:0',
            'current_stock' => 'nullable|numeric|min:0',
            'min_stock_alert' => 'nullable|integer|min:0',
            'wholesale_price' => 'nullable|integer|min:0',
            'wholesale_min_qty' => 'nullable|numeric|min:1',
            'price_tiers' => 'nullable|array',
            'price_tiers.*.min_quantity' => 'required_with:price_tiers|numeric|min:1',
            'price_tiers.*.unit_price' => 'required_with:price_tiers|integer|min:0',
            'unit_conversions' => 'nullable|array',
            'unit_conversions.*.unit_name' => 'required_with:unit_conversions|string|max:50',
            'unit_conversions.*.multiplier' => 'required_with:unit_conversions|numeric|min:0.01',
            'unit_conversions.*.selling_price' => 'required_with:unit_conversions|integer|min:0',
            'unit_conversions.*.barcode' => 'nullable|string|max:100',
            'bundle_items' => 'nullable|array',
            'bundle_items.*.item_product_id' => 'required_with:bundle_items|exists:products,id',
            'bundle_items.*.quantity' => 'required_with:bundle_items|numeric|min:0.01',
            'expiry_date' => 'nullable|date',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:2048',
            'image_source_url' => 'nullable|url|max:1000',
            'remove_image' => 'nullable|boolean',
        ]);

        $productType = $request->input('product_type', 'REGULAR');
        if ($productType === 'CONSIGNMENT' && ! $request->filled('consignor_id')) {
            throw ValidationException::withMessages(['consignor_id' => 'Produk titipan wajib memilih warga penitip.']);
        }
        if ($productType === 'BUNDLE' && empty($request->input('bundle_items'))) {
            throw ValidationException::withMessages(['bundle_items' => 'Produk paket (bundle) wajib memiliki minimal 1 produk komponen.']);
        }

        $imageUrl = $this->resolveImageUrl($request);

        return DB::transaction(function () use ($request, $imageUrl, $productType) {
            $product = Product::create([
                'name' => $request->name,
                'barcode' => $request->barcode,
                'category_id' => $request->category_id,
                'product_type' => $productType,
                'consignor_id' => $productType === 'CONSIGNMENT' ? $request->consignor_id : null,
                'consignor_split_price' => $productType === 'CONSIGNMENT' ? ($request->consignor_split_price ?? $request->cost_price ?? 0) : null,
                'unit' => $request->unit ?? 'pcs',
                'image_url' => $imageUrl,
                'selling_price' => $request->selling_price,
                'cost_price' => $request->cost_price ?? 0,
                'current_stock' => $productType === 'BUNDLE' ? 0 : ($request->current_stock ?? 0),
                'min_stock_alert' => $request->min_stock_alert ?? 5,
                'expiry_date' => $request->expiry_date,
                'is_active' => true,
            ]);

            $this->syncPriceTiers($product, $request);
            $this->syncUnitConversions($product, $request);
            $this->syncBundleItems($product, $request, $productType);

            AuditLog::log('CREATE', 'Product', $product->id, null, [
                'name' => $product->name,
                'product_type' => $productType,
                'selling_price' => $product->selling_price,
                'cost_price' => $product->cost_price,
            ]);

            return redirect()->route('owner.products.index')->with('success', "Produk {$product->name} berhasil ditambahkan.");
        });
    }

    /**
     * Perbarui Data Produk
     */
    public function update(Request $request, Product $product)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'barcode' => 'nullable|string|max:255|unique:products,barcode,'.$product->id,
            'category_id' => 'nullable|exists:categories,id',
            'product_type' => 'nullable|in:REGULAR,CONSIGNMENT,BUNDLE',
            'consignor_id' => 'nullable|exists:consignors,id',
            'consignor_split_price' => 'nullable|integer|min:0',
            'unit' => 'nullable|string|max:50',
            'selling_price' => 'required|integer|min:0',
            'cost_price' => 'nullable|integer|min:0',
            'min_stock_alert' => 'nullable|integer|min:0',
            'wholesale_price' => 'nullable|integer|min:0',
            'wholesale_min_qty' => 'nullable|numeric|min:1',
            'price_tiers' => 'nullable|array',
            'price_tiers.*.min_quantity' => 'required_with:price_tiers|numeric|min:1',
            'price_tiers.*.unit_price' => 'required_with:price_tiers|integer|min:0',
            'unit_conversions' => 'nullable|array',
            'unit_conversions.*.unit_name' => 'required_with:unit_conversions|string|max:50',
            'unit_conversions.*.multiplier' => 'required_with:unit_conversions|numeric|min:0.01',
            'unit_conversions.*.selling_price' => 'required_with:unit_conversions|integer|min:0',
            'unit_conversions.*.barcode' => 'nullable|string|max:100',
            'bundle_items' => 'nullable|array',
            'bundle_items.*.item_product_id' => 'required_with:bundle_items|exists:products,id',
            'bundle_items.*.quantity' => 'required_with:bundle_items|numeric|min:0.01',
            'expiry_date' => 'nullable|date',
            'is_active' => 'nullable|boolean',
            'image' => 'nullable|file|mimes:jpeg,jpg,png,webp|max:2048',
            'image_source_url' => 'nullable|url|max:1000',
            'remove_image' => 'nullable|boolean',
        ]);

        $productType = $request->input('product_type', $product->product_type);
        if ($productType === 'CONSIGNMENT' && ! $request->filled('consignor_id')) {
            throw ValidationException::withMessages(['consignor_id' => 'Produk titipan wajib memilih warga penitip.']);
        }
        if ($productType === 'BUNDLE' && $request->has('bundle_items') && empty($request->input('bundle_items'))) {
            throw ValidationException::withMessages(['bundle_items' => 'Produk paket (bundle) wajib memiliki minimal 1 produk komponen.']);
        }

        $oldValues = $product->toArray();
        $imageUrl = $this->resolveImageUrl($request, $product->image_url);

        return DB::transaction(function () use ($request, $product, $productType, $oldValues, $imageUrl) {
            $product->update([
                'name' => $request->name,
                'barcode' => $request->barcode,
                'category_id' => $request->category_id,
                'product_type' => $productType,
                'consignor_id' => $productType === 'CONSIGNMENT' ? $request->consignor_id : null,
                'consignor_split_price' => $productType === 'CONSIGNMENT' ? ($request->consignor_split_price ?? $request->cost_price ?? $product->consignor_split_price) : null,
                'unit' => $request->unit ?? $product->unit,
                'image_url' => $imageUrl,
                'selling_price' => $request->selling_price,
                'cost_price' => $request->cost_price ?? $product->cost_price,
                'min_stock_alert' => $request->min_stock_alert ?? $product->min_stock_alert,
                'expiry_date' => $request->expiry_date,
                'is_active' => $request->is_active ?? true,
            ]);

            if ($request->has('price_tiers') || ($request->has('wholesale_price') && $request->has('wholesale_min_qty'))) {
                $this->syncPriceTiers($product, $request);
            }
            if ($request->has('unit_conversions')) {
                $this->syncUnitConversions($product, $request);
            }
            if ($request->has('bundle_items') || $productType !== 'BUNDLE') {
                $this->syncBundleItems($product, $request, $productType);
            }

            AuditLog::log('UPDATE', 'Product', $product->id, $oldValues, $product->toArray());

            return redirect()->route('owner.products.index')->with('success', "Data produk {$product->name} berhasil diperbarui.");
        });
    }

    private function syncPriceTiers(Product $product, Request $request): void
    {
        ProductPriceTier::where('product_id', $product->id)->delete();

        $tiers = $request->input('price_tiers');
        if (is_array($tiers) && count($tiers) > 0) {
            foreach ($tiers as $tier) {
                ProductPriceTier::create([
                    'product_id' => $product->id,
                    'min_quantity' => $tier['min_quantity'],
                    'unit_price' => $tier['unit_price'],
                ]);
            }

            return;
        }

        if ($request->wholesale_price && $request->wholesale_min_qty) {
            ProductPriceTier::create([
                'product_id' => $product->id,
                'min_quantity' => $request->wholesale_min_qty,
                'unit_price' => $request->wholesale_price,
            ]);
        }
    }

    private function syncUnitConversions(Product $product, Request $request): void
    {
        ProductUnitConversion::where('product_id', $product->id)->delete();
        foreach ($request->input('unit_conversions', []) as $conv) {
            ProductUnitConversion::create([
                'product_id' => $product->id,
                'unit_name' => trim((string) $conv['unit_name']),
                'multiplier' => (float) $conv['multiplier'],
                'selling_price' => (int) $conv['selling_price'],
                'barcode' => $conv['barcode'] ?? null,
            ]);
        }
    }

    private function syncBundleItems(Product $product, Request $request, string $productType): void
    {
        ProductBundle::where('bundle_product_id', $product->id)->delete();
        if ($productType !== 'BUNDLE') {
            return;
        }
        foreach ($request->input('bundle_items', []) as $item) {
            if ((int) $item['item_product_id'] === $product->id) {
                continue;
            }
            ProductBundle::create([
                'bundle_product_id' => $product->id,
                'item_product_id' => (int) $item['item_product_id'],
                'quantity' => (float) $item['quantity'],
            ]);
        }
    }

    /**
     * Hapus Produk ke Tempat Sampah (Soft Delete)
     */
    public function destroy(Product $product)
    {
        $name = $product->name;
        $id = $product->id;

        $product->delete();

        AuditLog::log('DELETE', 'Product', $id, ['name' => $name], null);

        return redirect()->route('owner.products.index')->with('success', "Produk {$name} dipindahkan ke Tempat Sampah.");
    }

    /**
     * Tempat Sampah (Recycle Bin) untuk Pemulihan Data
     */
    public function recycleBin(Request $request)
    {
        return $this->index($request);
    }

    /**
     * Pulihkan Data dari Tempat Sampah
     */
    public function restore($id)
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $product->restore();

        AuditLog::log('RESTORE', 'Product', $product->id, null, ['name' => $product->name]);

        return redirect()->back()->with('success', "Produk {$product->name} berhasil dipulihkan dari Tempat Sampah.");
    }

    /**
     * Cari Referensi Gambar Produk dari Web (Bing Images)
     */
    public function searchImages(Request $request)
    {
        $request->validate([
            'q' => 'required|string|min:2|max:120',
        ]);

        $query = trim((string) $request->query('q'));

        try {
            $response = Http::timeout(8)
                ->withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                    'Accept-Language' => 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                ])
                ->get('https://www.bing.com/images/search', [
                    'q' => $query,
                    'form' => 'HDRSC2',
                    'first' => 1,
                    'tsc' => 'ImageBasicHover',
                ]);

            if (! $response->successful()) {
                return response()->json(['images' => [], 'message' => 'Pencarian gambar sedang sibuk. Silakan coba lagi.'], 200);
            }

            $html = $response->body();
            $images = [];
            $seen = [];

            if (preg_match_all('/\bm="([^"]+)"/', $html, $matches)) {
                foreach ($matches[1] as $rawAttr) {
                    $decoded = json_decode(html_entity_decode($rawAttr, ENT_QUOTES | ENT_HTML5, 'UTF-8'), true);
                    if (! is_array($decoded) || empty($decoded['murl'])) {
                        continue;
                    }
                    $murl = (string) $decoded['murl'];
                    $turl = (string) ($decoded['turl'] ?? $murl);

                    if (! $this->isPublicHttpUrl($murl) || isset($seen[$murl])) {
                        continue;
                    }

                    $seen[$murl] = true;
                    $images[] = [
                        'url' => $murl,
                        'thumb' => $this->isPublicHttpUrl($turl) ? $turl : $murl,
                    ];

                    if (count($images) >= 12) {
                        break;
                    }
                }
            }

            return response()->json(['images' => $images]);
        } catch (\Throwable $e) {
            return response()->json(['images' => [], 'message' => 'Tidak dapat menjangkau pencarian gambar.'], 200);
        }
    }

    private function resolveImageUrl(Request $request, ?string $existingUrl = null): ?string
    {
        if ($request->boolean('remove_image')) {
            $this->deleteLocalProductImage($existingUrl);

            return null;
        }

        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($file->getRealPath());
            $ext = match ($mime) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                default => null,
            };

            if (! $ext) {
                throw ValidationException::withMessages([
                    'image' => 'Format gambar harus JPG, PNG, atau WEBP yang valid.',
                ]);
            }

            $filename = Str::uuid()->toString().'.'.$ext;
            Storage::disk('public')->putFileAs('products', $file, $filename);
            $this->deleteLocalProductImage($existingUrl);

            return '/storage/products/'.$filename;
        }

        if ($request->filled('image_source_url')) {
            $sourceUrl = trim((string) $request->input('image_source_url'));
            if ($sourceUrl === $existingUrl) {
                return $existingUrl;
            }

            $savedUrl = $this->downloadExternalImage($sourceUrl);
            $this->deleteLocalProductImage($existingUrl);

            return $savedUrl;
        }

        return $existingUrl;
    }

    private function downloadExternalImage(string $url): string
    {
        $currentUrl = $url;

        for ($hop = 0; $hop < 3; $hop++) {
            $this->assertSafePublicUrl($currentUrl);

            $response = Http::timeout(8)
                ->withOptions([
                    'allow_redirects' => false,
                ])
                ->withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
                    'Accept' => 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
                ])
                ->get($currentUrl);

            if ($response->status() >= 300 && $response->status() < 400) {
                $location = $response->header('Location');
                if (! $location) {
                    break;
                }
                if (str_starts_with($location, '/')) {
                    $parts = parse_url($currentUrl);
                    $location = ($parts['scheme'] ?? 'https').'://'.($parts['host'] ?? '').$location;
                }
                $currentUrl = $location;

                continue;
            }

            if (! $response->successful()) {
                throw ValidationException::withMessages([
                    'image_source_url' => 'Gagal mengunduh gambar dari URL yang dipilih.',
                ]);
            }

            $body = $response->body();
            if ($body === '' || strlen($body) > 3 * 1024 * 1024) {
                throw ValidationException::withMessages([
                    'image_source_url' => 'Ukuran gambar melebihi batas maksimal 3 MB atau kosong.',
                ]);
            }

            $finfo = new \finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->buffer($body);
            $ext = match ($mime) {
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                'image/gif' => 'gif',
                default => null,
            };

            if (! $ext) {
                throw ValidationException::withMessages([
                    'image_source_url' => 'Tautan tidak mengembalikan berkas gambar yang valid.',
                ]);
            }

            $filename = Str::uuid()->toString().'.'.$ext;
            Storage::disk('public')->put('products/'.$filename, $body);

            return '/storage/products/'.$filename;
        }

        throw ValidationException::withMessages([
            'image_source_url' => 'Terlalu banyak pengalihan saat mengunduh gambar.',
        ]);
    }

    private function isPublicHttpUrl(string $url): bool
    {
        if (! filter_var($url, FILTER_VALIDATE_URL)) {
            return false;
        }

        $parts = parse_url($url);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            return false;
        }

        if ($host === 'localhost' || str_ends_with($host, '.local') || str_ends_with($host, '.internal')) {
            return false;
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return (bool) filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE);
        }

        return true;
    }

    private function assertSafePublicUrl(string $url): void
    {
        if (! $this->isPublicHttpUrl($url)) {
            throw ValidationException::withMessages([
                'image_source_url' => 'URL gambar tidak valid atau mengarah ke jaringan lokal.',
            ]);
        }

        $parts = parse_url($url);
        $port = $parts['port'] ?? null;
        if ($port !== null && ! in_array((int) $port, [80, 443], true)) {
            throw ValidationException::withMessages([
                'image_source_url' => 'Port URL gambar tidak diizinkan.',
            ]);
        }

        $host = (string) ($parts['host'] ?? '');
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            $ips = [$host];
        } else {
            $ips = [];
            $ipv4 = @gethostbynamel($host);
            if (is_array($ipv4)) {
                $ips = array_merge($ips, $ipv4);
            }
            if (function_exists('dns_get_record')) {
                $aaaa = @dns_get_record($host, DNS_AAAA);
                if (is_array($aaaa)) {
                    foreach ($aaaa as $rec) {
                        if (! empty($rec['ipv6'])) {
                            $ips[] = $rec['ipv6'];
                        }
                    }
                }
            }
        }

        if (empty($ips)) {
            throw ValidationException::withMessages([
                'image_source_url' => 'Host gambar tidak dapat diselesaikan.',
            ]);
        }

        foreach ($ips as $ip) {
            if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw ValidationException::withMessages([
                    'image_source_url' => 'Akses ke alamat IP internal atau privat diblokir.',
                ]);
            }
        }
    }

    private function deleteLocalProductImage(?string $url): void
    {
        if (! $url || ! str_starts_with($url, '/storage/products/')) {
            return;
        }

        $relative = substr($url, strlen('/storage/'));
        if ($relative !== '' && ! str_contains($relative, '..')) {
            Storage::disk('public')->delete($relative);
        }
    }
}
