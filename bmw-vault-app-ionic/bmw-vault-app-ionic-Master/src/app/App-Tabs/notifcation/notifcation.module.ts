import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular';

import { NotifcationPageRoutingModule } from './notifcation-routing.module';

import { NotifcationPage } from './notifcation.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    NotifcationPageRoutingModule
  ],
  declarations: [NotifcationPage]
})
export class NotifcationPageModule {}
