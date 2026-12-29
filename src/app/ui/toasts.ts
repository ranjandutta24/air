import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { NotifyService } from '../core/notify.service';

@Component({
  selector: 'sw-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="toasts" aria-live="polite">
      @for (t of notify.toasts(); track t.id) {
        <li class="toast" [class]="'toast ' + t.tone">
          <button class="toast-body" (click)="open.emit(t.flightId); notify.dismiss(t.id)">
            <strong>{{ t.title }}</strong><span>{{ t.body }}</span>
          </button>
          <button class="icon-btn" (click)="notify.dismiss(t.id)" aria-label="Dismiss">✕</button>
        </li>
      }
    </ol>
  `,
})
export class ToastsComponent {
  protected notify = inject(NotifyService);
  readonly open = output<string>();
}
