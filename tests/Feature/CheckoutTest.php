<?php

namespace Tests\Feature;

use App\Models\CashierShift;
use App\Models\Customer;
use App\Models\Product;
use App\Models\ProductPriceTier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private User $cashier;

    private Product $product;

    protected function setUp(): void
    {
        parent::setUp();
        $this->cashier = User::factory()->create(['role' => 'cashier', 'username' => 'k1']);
        CashierShift::create(['cashier_id' => $this->cashier->id, 'starting_cash' => 0, 'status' => 'open']);
        $this->product = Product::create([
            'name' => 'Gula', 'product_type' => 'REGULAR', 'unit' => 'kg',
            'selling_price' => 15000, 'cost_price' => 12000, 'current_stock' => 10, 'is_active' => true,
        ]);
    }

    private function pay(array $over = [], int $amount = 15000)
    {
        return $this->actingAs($this->cashier)->postJson('/pos/checkout', $over + [
            'items' => [['product_id' => $this->product->id, 'quantity' => 1]],
            'payments' => [['payment_method' => 'CASH', 'amount' => $amount]],
        ]);
    }

    public function test_server_ignores_client_price(): void
    {
        $this->pay(['items' => [['product_id' => $this->product->id, 'quantity' => 1, 'selling_price' => 0]]])
            ->assertOk();
        $this->assertDatabaseHas('sales', ['final_amount' => 15000]);
    }

    public function test_underpayment_rejected(): void
    {
        $this->pay([], 1000)->assertStatus(422)->assertJsonValidationErrors('payments');
        $this->assertEquals(10, $this->product->fresh()->current_stock);
    }

    public function test_insufficient_stock_is_422_and_rolls_back(): void
    {
        $this->pay(['items' => [['product_id' => $this->product->id, 'quantity' => 11]]], 165000)
            ->assertStatus(422)->assertJsonValidationErrors('items');
        $this->assertDatabaseCount('sales', 0);
    }

    public function test_price_tier_applied(): void
    {
        ProductPriceTier::create(['product_id' => $this->product->id, 'min_quantity' => 5, 'unit_price' => 13000]);
        $this->pay(['items' => [['product_id' => $this->product->id, 'quantity' => 5]]], 65000)->assertOk();
        $this->assertDatabaseHas('sales', ['final_amount' => 65000]);
    }

    public function test_tempo_requires_customer_and_respects_limit(): void
    {
        $tempo = ['payments' => [['payment_method' => 'TEMPO', 'amount' => 15000]]];
        $this->pay($tempo)->assertStatus(422);

        $c = Customer::create(['name' => 'Bu Ani', 'credit_limit' => 10000, 'is_active' => true]);
        $this->pay($tempo + ['customer_id' => $c->id])->assertStatus(422);

        $c->update(['credit_limit' => 50000]);
        $this->pay($tempo + ['customer_id' => $c->id])->assertOk();
        $this->assertDatabaseHas('customer_receivables', ['customer_id' => $c->id, 'remaining_balance' => 15000]);
    }

    public function test_receipt_requires_signed_url(): void
    {
        $url = $this->pay()->assertOk()->json('receipt_url');
        $this->assertNotEmpty($url);
        $this->get($url)->assertOk();
        $this->get(preg_replace('/signature=.*/', 'signature=bad', $url))->assertForbidden();
    }

    public function test_register_closed(): void
    {
        $this->get('/register')->assertNotFound();
    }
}
