import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/i18n/language.service';
import { HwCtaBannerComponent } from '../../components/hw-cta-banner/hw-cta-banner.component';
import { HwHowItWorksComponent } from '../../components/hw-how-it-works/hw-how-it-works.component';
import { HwRevealDirective } from '../../components/hw-reveal.directive';

@Component({
  selector: 'app-about-page',
  standalone: true,
  imports: [RouterLink, HwHowItWorksComponent, HwCtaBannerComponent, HwRevealDirective],
  templateUrl: './about.html',
  styleUrl: './about.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutPage {
  protected readonly i18n = inject(LanguageService);
  protected readonly failedPhotos = signal<Record<string, boolean>>({});

  protected readonly verificationPillars = [
    {
      icon: 'bi-shield-check',
      titleKey: 'about.verify1Title',
      textKey: 'about.verify1Text',
      tone: 'primary',
    },
    {
      icon: 'bi-paypal',
      titleKey: 'about.verify2Title',
      textKey: 'about.verify2Text',
      tone: 'secondary',
    },
    {
      icon: 'bi-gift',
      titleKey: 'about.verify3Title',
      textKey: 'about.verify3Text',
      tone: 'accent',
    },
    {
      icon: 'bi-chat-square-text',
      titleKey: 'about.verify4Title',
      textKey: 'about.verify4Text',
      tone: 'dark',
    },
  ] as const;

      protected readonly teamMembers = [
    {
      name: 'Omar Salah',
      nameAr: 'عمر صلاح',
      initials: 'OS',
      photoUrl: '/images/team/omar.jpg',
      roleKey: 'about.team1Role',
      bioKey: 'about.team1Bio',
      githubUrl: 'https://github.com',
      linkedinUrl: 'https://linkedin.com',
      stickerIcon: 'bi-diagram-3-fill',
      stickerEn: 'Architecture',
      stickerAr: 'المعمارية',
      lead:true,
    },
    {
      name: 'Hayat Obeidat',
      nameAr: 'حياة عبيدات',
      initials: 'HO',
      photoUrl: '/images/team/hayat.jpg',
      roleKey: 'about.team2Role',
      bioKey: 'about.team2Bio',
      githubUrl: 'https://github.com',
      linkedinUrl: 'https://linkedin.com',
      stickerIcon: 'bi-shield-lock-fill',
      stickerEn: 'Auth & Reports',
      stickerAr: 'المصادقة',
      lead:false,


    },
    {
      name: 'Bayan Ishtaiwi',
      nameAr: 'بيان اشتيوي',
      initials: 'BI',
      photoUrl: '/images/team/bayan.jpg',
      roleKey: 'about.team3Role',
      bioKey: 'about.team3Bio',
      githubUrl: 'https://github.com',
      linkedinUrl: 'https://linkedin.com',
      stickerIcon: 'bi-kanban-fill',
      stickerEn: 'Campaigns',
      stickerAr: 'الحملات',
      lead:false,


    },
    {
      name: 'Obieda Kanani',
      nameAr: 'عبيدة كنعاني',
      initials: 'OK',
      photoUrl: '/images/team/obieda.jpg',
      roleKey: 'about.team4Role',
      bioKey: 'about.team4Bio',
      githubUrl: 'https://github.com',
      linkedinUrl: 'https://linkedin.com',
      stickerIcon: 'bi-paypal',
      stickerEn: 'PayPal & KPIs',
      stickerAr: 'المدفوعات',
      lead:false,


    },
    {
      name: 'Diana Ananabeh',
      nameAr: 'ديانا عنانبة',
      initials: 'DA',
      photoUrl: '/images/team/diana.jpg',
      roleKey: 'about.team5Role',
      bioKey: 'about.team5Bio',
      githubUrl: 'https://github.com',
      linkedinUrl: 'https://linkedin.com',
      stickerIcon: 'bi-bell-fill',
      stickerEn: 'Updates & Jobs',
      stickerAr: 'الإشعارات',
      lead:false,

    },
  ] as const;



  protected onPhotoError(name: string): void {
    this.failedPhotos.update((prev) => ({ ...prev, [name]: true }));
  }
}
