import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, Router } from '@angular/router';
import { AuthService } from '../Services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class RoleGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot): boolean {
    const expectedRoles: string[] = route.data['roles'];
    const currentUser = this.authService.getCurrentUser();

    if (!currentUser || !currentUser.token) {
      this.router.navigate(['/login']);
      return false;
    }

    const hasRole = expectedRoles.includes(currentUser.role || '');
    if (!hasRole) {
      this.router.navigate(['/not-authorized']);
    }

    return hasRole;
  }
}
