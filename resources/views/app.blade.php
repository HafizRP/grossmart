<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        <title inertia>{{ config('app.name', 'Grossmart') }}</title>

        <!-- Prevent Dark Mode FOUC before React mounts -->
        <script>
            (function () {
                try {
                    var t = localStorage.getItem('grossmart_theme_v2') === 'dark' ? 'dark' : 'light';
                    var r = document.documentElement;
                    r.setAttribute('data-theme', t);
                    r.classList.remove('dark', 'light');
                    r.classList.add(t);
                    r.style.colorScheme = t;
                } catch (e) {}
            })();
        </script>

        <!-- Fonts -->
        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=inter:400,500,600,700&display=swap" rel="stylesheet" />

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased bg-gray-50 text-gray-900 dark:bg-slate-950 dark:text-slate-100">
        @inertia
    </body>
</html>
