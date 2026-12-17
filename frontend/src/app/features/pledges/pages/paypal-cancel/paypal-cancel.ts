import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-paypal-cancel',
  imports: [RouterLink],
  templateUrl: './paypal-cancel.html',
  styleUrl: './paypal-cancel.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaypalCancel {}
