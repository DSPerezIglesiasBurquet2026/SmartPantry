import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService, ConfigStateService, LocalizationPipe } from '@abp/ng.core';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [RouterLink, LocalizationPipe],
})
export class HomeComponent {
  private authService = inject(AuthService);
  private configState = inject(ConfigStateService);

  get hasLoggedIn(): boolean {
    return this.authService.isAuthenticated;
  }

  get currentUserName(): string | null {
    const user = this.configState.getOne('currentUser');
    return user?.userName ?? null;
  }

  login(): void {
    this.authService.navigateToLogin();
  }
}
