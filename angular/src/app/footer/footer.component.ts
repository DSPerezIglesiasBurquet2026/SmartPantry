import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LocalizationPipe } from '@abp/ng.core';

@Component({
  selector: 'abp-footer',
  template: `
    <div class="lpx-footbar-container end-0">
      <div class="lpx-footbar flex-wrap gap-2 py-2">
        <div class="lpx-footbar-copyright small">
          <span>{{ currentYear }} © </span>
          <span class="fw-semibold">{{ '::AppName' | abpLocalization }}</span>
          <span class="text-muted ms-2">
            {{ '::Footer:EthicalNotice' | abpLocalization }}
          </span>
        </div>
        <div class="lpx-footbar-solo-links small">
          <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener noreferrer">
            Open Food Facts
          </a>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [LocalizationPipe],
})
export class FooterComponent {
  currentYear = new Date().getFullYear();
}
