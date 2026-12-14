import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { forkJoin, of } from 'rxjs';
import { switchMap, exhaustMap, map, catchError } from 'rxjs/operators';
import { CategoriesService } from '@app/services/tempService/categories.service';
import { BrandsService } from '@app/services/tempService/brands.service';
import { ConfigService } from '@app/services/tempService/config.service';
import { ConfigActions } from './config.actions';

@Injectable()
export class ConfigEffects {
  private actions$ = inject(Actions);
  private categoriesService = inject(CategoriesService);
  private brandsService = inject(BrandsService);
  private configService = inject(ConfigService);

  load$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ConfigActions.load),
      switchMap(() =>
        forkJoin({
          categories: this.categoriesService.getCategories(),
          brands: this.brandsService.getBrands(),
        }).pipe(
          map(({ categories, brands }) =>
            ConfigActions.loadSuccess({ categories, brands }),
          ),
          catchError(err =>
            of(
              ConfigActions.loadFailure({
                error: err?.message ?? 'Помилка завантаження конфігурації',
              }),
            ),
          ),
        ),
      ),
    ),
  );

  loadPricing$ = createEffect(() =>
    this.actions$.pipe(
      ofType(ConfigActions.loadPricing),
      exhaustMap(() =>
        this.configService.getPricing().pipe(
          map(res =>
            ConfigActions.loadPricingSuccess({ tiers: res.tiers ?? [] }),
          ),
          catchError(err =>
            of(
              ConfigActions.loadPricingFailure({
                error:
                  err?.message ?? 'Не вдалося завантажити ціни за кількістю',
              }),
            ),
          ),
        ),
      ),
    ),
  );
}
