import { ConfigStateService, PermissionService } from '@abp/ng.core';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

export const adminGuard: CanActivateFn = () => {
  const permissionService = inject(PermissionService);
  const configState = inject(ConfigStateService);
  const router = inject(Router);

  const hasPermission = permissionService.getGrantedPolicy('SmartPantry.Admin');
  const currentUser = configState.getOne('currentUser');
  const roles: string[] = currentUser?.roles ?? [];
  const isAdminRole = roles.some(role => role.toLowerCase() === 'admin');

  if (hasPermission || isAdminRole) {
    return true;
  }

  return router.createUrlTree(['/']);
};
