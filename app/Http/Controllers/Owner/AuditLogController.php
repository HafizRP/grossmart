<?php

namespace App\Http\Controllers\Owner;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        $action = $request->query('action');
        $entityType = $request->query('entity_type');
        $userId = $request->query('user_id');
        $date = $request->query('date');

        $query = AuditLog::with('user')->latest('id');

        if ($action) {
            $query->where('action', $action);
        }
        if ($entityType) {
            $query->where('entity_type', $entityType);
        }
        if ($userId) {
            $query->where('user_id', $userId);
        }
        if ($date) {
            $query->whereDate('created_at', $date);
        }

        $logs = $query->paginate(30)->withQueryString();

        $actions = AuditLog::distinct()->orderBy('action')->pluck('action')->all();
        $entities = AuditLog::distinct()->orderBy('entity_type')->pluck('entity_type')->all();
        $users = User::orderBy('name')->get(['id', 'name']);

        return Inertia::render('Owner/AuditLogs/Index', [
            'logs' => $logs,
            'actions' => $actions,
            'entities' => $entities,
            'users' => $users,
            'filters' => [
                'action' => $action,
                'entity_type' => $entityType,
                'user_id' => $userId,
                'date' => $date,
            ],
        ]);
    }
}
