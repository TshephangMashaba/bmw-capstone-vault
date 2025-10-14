import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { NotifcationPage } from './notifcation.page';

const routes: Routes = [
  {
    path: '',
    component: NotifcationPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class NotifcationPageRoutingModule {}
