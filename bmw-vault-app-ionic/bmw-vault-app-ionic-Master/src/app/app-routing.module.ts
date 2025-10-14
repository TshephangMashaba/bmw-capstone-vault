import { NgModule } from '@angular/core';
import { LaunchScreenComponent } from './Launch-Screen/Launch-Screen.component';
import { LogInComponent } from './User-Subsystem/Log-In/Log-In.component';
import { OtpAuthComponent } from './User-Subsystem/otp-auth/otp-auth.component';
import { ForgotPasswordComponent } from './User-Subsystem/forgot-password/forgot-password.component';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';
import { NotifcationPage } from './App-Tabs/notifcation/notifcation.page';
import { AssetDetailsComponent } from './App-Tabs/asset-details/asset-details.component';
import { QrDetailsComponent } from './App-Tabs/qr-details/qr-details.component';
import { AuthGuard } from './guards/auth.guard';

const routes: Routes = [
 {
    path: '',
    redirectTo: 'Launch-Screen',
    pathMatch: 'full'
  },
  {
    path: 'Launch-Screen',
    component: LaunchScreenComponent
  },
  {
    path: 'login',
    component: LogInComponent
  },
  {
  path: 'verify-account',
  component: OtpAuthComponent
  },
  {
  path: 'forgot-password',
  component: ForgotPasswordComponent
  },
  {
    path: 'home',
    loadChildren: () => import('./App-Tabs/home/home.module').then( m => m.HomePageModule),
    canActivate: [AuthGuard]
  },
  {
    path: 'assets',
    loadChildren: () => import('./App-Tabs/assets/assets.module').then( m => m.AssetsPageModule),
      canActivate: [AuthGuard]
  },
  {
    path: 'vault',
    loadChildren: () => import('./App-Tabs/vault/vault.module').then( m => m.VaultPageModule),
      canActivate: [AuthGuard]
  },
 {
  path: 'notification',
 component: NotifcationPage,
   canActivate: [AuthGuard]
  },
  {
    path: 'account',
    loadChildren: () => import('./App-Tabs/account/account.module').then( m => m.AccountPageModule),
      canActivate: [AuthGuard]
  },
  {
    path: 'notifcation',
    loadChildren: () => import('./App-Tabs/notifcation/notifcation.module').then( m => m.NotifcationPageModule),
      canActivate: [AuthGuard]
  },
  {
    path: 'assets/:id',
    component: QrDetailsComponent
  },





];
@NgModule({
  imports: [
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],
  exports: [RouterModule]
})
export class AppRoutingModule {}
