import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cashier' },
  { path: 'cashier', title: 'الكاشير', loadComponent: () => import('./pages/cashier').then((m) => m.Cashier) },
  { path: 'sales', title: 'سجل المبيعات', loadComponent: () => import('./pages/sales').then((m) => m.Sales) },
  { path: 'inventory', title: 'المخزون', loadComponent: () => import('./pages/inventory').then((m) => m.Inventory) },
  { path: 'reports', title: 'التقارير', loadComponent: () => import('./pages/reports').then((m) => m.Reports) },
  { path: '**', redirectTo: 'cashier' },
];
