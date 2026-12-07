<?php

namespace App\Http\Requests\Pos;

use Illuminate\Foundation\Http\FormRequest;

class CheckoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'client_uuid' => 'nullable|string|max:64',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|exists:products,id',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit_name' => 'nullable|string',
            'items.*.discount' => 'nullable|integer|min:0',
            'customer_id' => 'nullable|exists:customers,id',
            'discount' => 'nullable|integer|min:0',
            'discount_reason' => 'nullable|string|max:255',
            'voucher_code' => 'nullable|string|max:50',
            'points_redeemed' => 'nullable|integer|min:0',
            'rounding_amount' => 'nullable|integer|between:-1000,1000',
            'payments' => 'required|array|min:1',
            'payments.*.payment_method' => 'required|in:CASH,TRANSFER,TEMPO',
            'payments.*.amount' => 'required|integer|min:0',
            'payments.*.payment_reference' => 'nullable|string|max:255',
            'cash_received' => 'nullable|integer|min:0',
            'tempo_due_date' => 'nullable|date|after_or_equal:today',
        ];
    }
}
