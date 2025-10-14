/* tslint:disable:no-unused-variable */

import { TestBed, async, inject } from '@angular/core/testing';
import { SystemLoadersService } from './system-loaders.service';

describe('Service: SystemLoaders', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [SystemLoadersService]
    });
  });

  it('should ...', inject([SystemLoadersService], (service: SystemLoadersService) => {
    expect(service).toBeTruthy();
  }));
});
