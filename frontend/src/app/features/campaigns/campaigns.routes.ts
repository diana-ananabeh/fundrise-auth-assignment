import { Routes } from '@angular/router';

/**
 * TEMPORARY (FE-02): lets /campaigns resolve so PublicLayout renders.
 * An empty-path route with no component is valid; the sample card lives in
 * PublicLayout itself. DELETE this when the real campaign routes land.
 */
export const CAMPAIGNS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', children: [] }, // TEMP FE-02
];
