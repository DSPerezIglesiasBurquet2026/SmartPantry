import { authGuard, permissionGuard } from '@abp/ng.core';
import { Routes } from '@angular/router';
import { adminGuard } from './admin-metrics/admin.guard';

export const APP_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./home/home.component').then(c => c.HomeComponent),
  },
  {
    path: 'account',
    loadChildren: () => import('@abp/ng.account').then(c => c.createRoutes()),
  },
  {
    path: 'identity',
    loadChildren: () => import('@abp/ng.identity').then(c => c.createRoutes()),
  },
  {
    path: 'setting-management',
    loadChildren: () => import('@abp/ng.setting-management').then(c => c.createRoutes()),
  },
  {
    path: 'books',
    loadComponent: () => import('./book/book.component').then(c => c.BookComponent),
    canActivate: [authGuard, permissionGuard],
  },
  {
    path: 'authors',
    loadComponent: () => import('./author/author.component').then(c => c.AuthorComponent),
    canActivate: [authGuard, permissionGuard],
  },
  //  Ruta de Mi Despensa agregada
  {
    path: 'pantry',
    loadComponent: () => import('./pantry/pantry.component').then(c => c.PantryComponent),
    canActivate: [authGuard], // Solo authGuard, como pide el requerimiento
  },
  {
    path: 'catalog',
    loadComponent: () => import('./catalog/catalog.component').then(c => c.CatalogComponent),
    canActivate: [authGuard],
  },
  {
    path: 'preferences',
    loadComponent: () =>
      import('./preferences/preferences.component').then(c => c.PreferencesComponent),
    canActivate: [authGuard],
  },
  {
    path: 'admin/metrics',
    loadComponent: () =>
      import('./admin-metrics/admin-metrics.component').then(c => c.AdminMetricsComponent),
    canActivate: [authGuard, adminGuard],
  },
];
