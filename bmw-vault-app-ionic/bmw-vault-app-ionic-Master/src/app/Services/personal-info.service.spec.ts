/* tslint:disable:no-unused-variable */

import { TestBed, async, inject } from '@angular/core/testing';
import { PersonalInfoService } from './personal-info.service';

describe('Service: PersonalInfo', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PersonalInfoService]
    });
  });

  it('should ...', inject([PersonalInfoService], (service: PersonalInfoService) => {
    expect(service).toBeTruthy();
  }));
});
