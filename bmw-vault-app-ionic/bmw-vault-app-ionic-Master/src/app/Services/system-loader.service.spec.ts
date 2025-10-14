/* tslint:disable:no-unused-variable */

import { TestBed, async, inject } from '@angular/core/testing';
import { SystemLoaderService } from './system-loader.service';

describe('Service: SystemLoader', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SystemLoaderService]
    });
  });

  it('should ...', inject([SystemLoaderService], (service: SystemLoaderService) => {
    expect(service).toBeTruthy();
  }));
});
