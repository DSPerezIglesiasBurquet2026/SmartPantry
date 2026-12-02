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
        iconClass: 'fas fa-box',
        order: 2,
        layout: eLayoutType.application,
      },
      {
        path: '/catalog',
        name: 'Catálogo de Alimentos',
        iconClass: 'fa fa-search',
        order: 3,
        layout: eLayoutType.application,
      },
      {
        path: '/preferences',
        name: '::Menu:Preferences',
        iconClass: 'fa fa-sliders-h',
        order: 4,
        layout: eLayoutType.application,
      },
    ]);
  };
}
