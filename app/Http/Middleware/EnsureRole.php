<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $role, ?string $permission = null): Response
    {
        $user = $request->user();

        if (! $user) {
            return redirect()->route('login');
        }

        if (! $user->is_active) {
            auth()->logout();

            return redirect()->route('login')->withErrors(['username' => 'Akun Anda dinonaktifkan. Hubungi pemilik toko.']);
        }

        // Owner lolos penuh; kasir hanya boleh masuk jika punya permission spesifik yang disyaratkan route.
        if ($role === 'owner' && ! $user->isOwner() && (! $permission || ! $user->hasPermission($permission))) {
            if ($request->expectsJson()) {
                return response()->json(['message' => 'Akses ditolak.'], 403);
            }

            return redirect()->route('pos.index')->with('error', 'Anda tidak memiliki hak akses untuk membuka menu tersebut.');
        }

        return $next($request);
    }
}
