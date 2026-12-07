<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Category;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CategoryController extends Controller
{
    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->whereNull('deleted_at')],
        ]);

        $category = Category::create([
            'name' => trim($validated['name']),
            'is_active' => true,
        ]);

        AuditLog::log('CREATE', 'Category', $category->id, null, ['name' => $category->name]);

        return redirect()->back()->with('success', "Kategori {$category->name} berhasil ditambahkan.");
    }

    public function update(Request $request, Category $category)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('categories', 'name')->ignore($category->id)->whereNull('deleted_at')],
            'is_active' => 'nullable|boolean',
        ]);

        $old = $category->only(['name', 'is_active']);
        $category->update([
            'name' => trim($validated['name']),
            'is_active' => $validated['is_active'] ?? $category->is_active,
        ]);

        AuditLog::log('UPDATE', 'Category', $category->id, $old, $category->only(['name', 'is_active']));

        return redirect()->back()->with('success', "Kategori {$category->name} berhasil diperbarui.");
    }

    public function destroy(Category $category)
    {
        if (Product::where('category_id', $category->id)->exists()) {
            return redirect()->back()->withErrors([
                'message' => "Kategori {$category->name} masih digunakan oleh produk aktif/arsip dan tidak dapat dihapus.",
            ]);
        }

        $name = $category->name;
        $id = $category->id;
        $category->delete();

        AuditLog::log('DELETE', 'Category', $id, ['name' => $name], null);

        return redirect()->back()->with('success', "Kategori {$name} berhasil dihapus.");
    }
}
