import { RoutesService, eLayoutType } from '@abp/ng.core';
import { APP_INITIALIZER } from '@angular/core';

export const APP_ROUTE_PROVIDER = [
  { provide: APP_INITIALIZER, useFactory: configureRoutes, deps: [RoutesService], multi: true },
];

function configureRoutes(routes: RoutesService) {
  return () => {
    routes.add([
      {
        path: '/',
        name: '::Menu:Home',
        iconClass: 'fas fa-home',
        order: 1,
        layout: eLayoutType.application,
      },
      {
        path: '/pantry',
        name: '::Menu:Pantry',
        iconClass: 'fas fa-box-open',
        order: 2,
        layout: eLayoutType.application,
      },
      {
        path: '/catalog',
        name: '::Menu:Catalog',
        iconClass: 'fas fa-search',
        order: 3,
        layout: eLayoutType.application,
      },
      {
        path: '/preferences',
        name: '::Menu:Preferences',
        iconClass: 'fas fa-heartbeat',
        order: 4,
        layout: eLayoutType.application,
      },
      {
        path: '/admin/metrics',
        name: '::Menu:IntegrationMetrics',
        iconClass: 'fas fa-chart-line',
        order: 5,
        layout: eLayoutType.application,
        requiredPolicy: 'SmartPantry.Admin',
      },
    ]);
  };
}
