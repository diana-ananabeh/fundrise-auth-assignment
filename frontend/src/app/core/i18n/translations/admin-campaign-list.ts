export const ADMIN_CAMPAIGN_LIST_EN: Record<string, string> = {
  'adminCampaignList.description':
    'Manage live, successful and failed campaigns.',
  'adminCampaignList.warning':
    'Cancelling a campaign stops fundraising. All paid pledges will be refunded through background processing. Cancellation does not mean that refunds have already completed.',

  'adminCampaignList.statusGroup': 'Campaign status',
  'adminCampaignList.status.Live': 'Live',
  'adminCampaignList.status.Successful': 'Successful',
  'adminCampaignList.status.Failed': 'Failed',

  'adminCampaignList.search': 'Search',
  'adminCampaignList.searchPlaceholder': 'Search campaigns...',
  'adminCampaignList.category': 'Category',
  'adminCampaignList.allCategories': 'All categories',
  'adminCampaignList.sort': 'Sort by',
  'adminCampaignList.sort.Newest': 'Newest',
  'adminCampaignList.sort.MostFunded': 'Most funded',
  'adminCampaignList.sort.EndingSoon': 'Ending soon',
  'adminCampaignList.clear': 'Clear filters',
  'adminCampaignList.categoriesError': 'Unable to load categories.',
  'adminCampaignList.retry': 'Retry',

  'adminCampaignList.loading.Live': 'Loading live campaigns...',
  'adminCampaignList.loading.Successful': 'Loading successful campaigns...',
  'adminCampaignList.loading.Failed': 'Loading failed campaigns...',
  'adminCampaignList.empty.Live': 'No live campaigns',
  'adminCampaignList.empty.Successful': 'No successful campaigns',
  'adminCampaignList.empty.Failed': 'No failed campaigns',
  'adminCampaignList.refreshing.Live': 'Refreshing live campaigns...',
  'adminCampaignList.refreshing.Successful':
    'Refreshing successful campaigns...',
  'adminCampaignList.refreshing.Failed': 'Refreshing failed campaigns...',
  'adminCampaignList.loadError': 'Unable to load campaigns',
  'adminCampaignList.emptyMessage':
    'No campaigns match the selected filters.',

  'adminCampaignList.column.campaign': 'Campaign',
  'adminCampaignList.column.owner': 'Owner',
  'adminCampaignList.column.category': 'Category',
  'adminCampaignList.column.raised': 'Raised',
  'adminCampaignList.column.goal': 'Goal',
  'adminCampaignList.column.funding': 'Funding',
  'adminCampaignList.column.backers': 'Backers',
  'adminCampaignList.column.endDate': 'End date',
  'adminCampaignList.column.status': 'Status',
  'adminCampaignList.column.actions': 'Actions',

  'adminCampaignList.view': 'View',
  'adminCampaignList.cancel': 'Cancel',
  'adminCampaignList.cancelling': 'Cancelling...',
  'adminCampaignList.cancelLabel': 'Cancel {name}',
  'adminCampaignList.cancellingLabel': 'Cancelling {name}',

  'adminCampaignList.count.Live': '{count} live campaign(s)',
  'adminCampaignList.count.Successful': '{count} successful campaign(s)',
  'adminCampaignList.count.Failed': '{count} failed campaign(s)',

  'adminCampaignList.dialog.title': 'Cancel campaign',
  'adminCampaignList.dialog.message':
    'Cancel {name}? All paid pledges will be refunded through background processing. This action cannot be undone. Enter a reason of up to 1000 characters.',
  'adminCampaignList.dialog.keep': 'Keep campaign',
  'adminCampaignList.dialog.reason': 'Cancellation reason',
  'adminCampaignList.dialog.placeholder':
    'Enter the cancellation reason...',

  'adminCampaignList.error.verify':
    'Campaign status could not be verified. Close this dialog and refresh the list before retrying.',
  'adminCampaignList.error.unavailable':
    'This campaign is no longer available in the live campaigns list. Close this dialog and refresh the list.',
  'adminCampaignList.error.reasonRequired':
    'Cancellation reason is required.',
  'adminCampaignList.error.reasonLength':
    'Cancellation reason cannot exceed 1000 characters.',
  'adminCampaignList.error.unconfirmed':
    'Cancellation could not be confirmed. Check the campaign status before retrying.',
  'adminCampaignList.error.engineering':
    'Cancellation could not be confirmed. Contact engineering before retrying.',
  'adminCampaignList.error.connection':
    'Unable to connect to the server. Check the campaign status before retrying.',

  'adminCampaignList.success.cancelled':
    'Campaign "{name}" cancelled. Refunds are processed separately in the background.',
  'adminCampaignList.error.refundQueue':
    'Campaign "{name}" was cancelled, but refunds could not be queued. Contact engineering.',
};

export const ADMIN_CAMPAIGN_LIST_AR: Record<string, string> = {
  'adminCampaignList.description':
    'إدارة الحملات النشطة والناجحة وغير الناجحة.',
  'adminCampaignList.warning':
    'يوقف إلغاء الحملة جمع التبرعات. ستُسترد جميع التبرعات المدفوعة عبر المعالجة الخلفية. إلغاء الحملة لا يعني أن عمليات الاسترداد قد اكتملت بالفعل.',

  'adminCampaignList.statusGroup': 'حالة الحملة',
  'adminCampaignList.status.Live': 'نشطة',
  'adminCampaignList.status.Successful': 'ناجحة',
  'adminCampaignList.status.Failed': 'غير ناجحة',

  'adminCampaignList.search': 'البحث',
  'adminCampaignList.searchPlaceholder': 'ابحث عن الحملات...',
  'adminCampaignList.category': 'التصنيف',
  'adminCampaignList.allCategories': 'جميع التصنيفات',
  'adminCampaignList.sort': 'الترتيب حسب',
  'adminCampaignList.sort.Newest': 'الأحدث',
  'adminCampaignList.sort.MostFunded': 'الأكثر تمويلًا',
  'adminCampaignList.sort.EndingSoon': 'تنتهي قريبًا',
  'adminCampaignList.clear': 'مسح التصفية',
  'adminCampaignList.categoriesError': 'تعذّر تحميل التصنيفات.',
  'adminCampaignList.retry': 'إعادة المحاولة',

  'adminCampaignList.loading.Live': 'جارٍ تحميل الحملات النشطة...',
  'adminCampaignList.loading.Successful': 'جارٍ تحميل الحملات الناجحة...',
  'adminCampaignList.loading.Failed':
    'جارٍ تحميل الحملات غير الناجحة...',
  'adminCampaignList.empty.Live': 'لا توجد حملات نشطة',
  'adminCampaignList.empty.Successful': 'لا توجد حملات ناجحة',
  'adminCampaignList.empty.Failed': 'لا توجد حملات غير ناجحة',
  'adminCampaignList.refreshing.Live': 'جارٍ تحديث الحملات النشطة...',
  'adminCampaignList.refreshing.Successful':
    'جارٍ تحديث الحملات الناجحة...',
  'adminCampaignList.refreshing.Failed':
    'جارٍ تحديث الحملات غير الناجحة...',
  'adminCampaignList.loadError': 'تعذّر تحميل الحملات',
  'adminCampaignList.emptyMessage':
    'لا توجد حملات تطابق عوامل التصفية المحددة.',

  'adminCampaignList.column.campaign': 'الحملة',
  'adminCampaignList.column.owner': 'صاحب الحملة',
  'adminCampaignList.column.category': 'التصنيف',
  'adminCampaignList.column.raised': 'المبلغ المجموع',
  'adminCampaignList.column.goal': 'الهدف',
  'adminCampaignList.column.funding': 'نسبة التمويل',
  'adminCampaignList.column.backers': 'الداعمون',
  'adminCampaignList.column.endDate': 'تاريخ الانتهاء',
  'adminCampaignList.column.status': 'الحالة',
  'adminCampaignList.column.actions': 'الإجراءات',

  'adminCampaignList.view': 'عرض',
  'adminCampaignList.cancel': 'إلغاء',
  'adminCampaignList.cancelling': 'جارٍ الإلغاء...',
  'adminCampaignList.cancelLabel': 'إلغاء {name}',
  'adminCampaignList.cancellingLabel': 'جارٍ إلغاء {name}',

  'adminCampaignList.count.Live': 'عدد الحملات النشطة: {count}',
  'adminCampaignList.count.Successful': 'عدد الحملات الناجحة: {count}',
  'adminCampaignList.count.Failed': 'عدد الحملات غير الناجحة: {count}',

  'adminCampaignList.dialog.title': 'إلغاء الحملة',
  'adminCampaignList.dialog.message':
    'هل تريد إلغاء {name}؟ ستُسترد جميع التبرعات المدفوعة عبر المعالجة الخلفية. لا يمكن التراجع عن هذا الإجراء. أدخل سببًا لا يتجاوز 1000 حرف.',
  'adminCampaignList.dialog.keep': 'الاحتفاظ بالحملة',
  'adminCampaignList.dialog.reason': 'سبب الإلغاء',
  'adminCampaignList.dialog.placeholder': 'أدخل سبب إلغاء الحملة...',

  'adminCampaignList.error.verify':
    'تعذّر التحقق من حالة الحملة. أغلق هذه النافذة وحدّث القائمة قبل إعادة المحاولة.',
  'adminCampaignList.error.unavailable':
    'لم تعد هذه الحملة موجودة في قائمة الحملات النشطة. أغلق هذه النافذة وحدّث القائمة.',
  'adminCampaignList.error.reasonRequired': 'سبب الإلغاء مطلوب.',
  'adminCampaignList.error.reasonLength':
    'يجب ألا يتجاوز سبب الإلغاء 1000 حرف.',
  'adminCampaignList.error.unconfirmed':
    'تعذّر تأكيد إلغاء الحملة. تحقّق من حالتها قبل إعادة المحاولة.',
  'adminCampaignList.error.engineering':
    'تعذّر تأكيد إلغاء الحملة. تواصل مع الفريق التقني قبل إعادة المحاولة.',
  'adminCampaignList.error.connection':
    'تعذّر الاتصال بالخادم. تحقّق من حالة الحملة قبل إعادة المحاولة.',

  'adminCampaignList.success.cancelled':
    'تم إلغاء الحملة "{name}". تُعالج عمليات الاسترداد بشكل منفصل في الخلفية.',
  'adminCampaignList.error.refundQueue':
    'تم إلغاء الحملة "{name}"، لكن تعذّرت إضافة عمليات الاسترداد إلى قائمة الانتظار. تواصل مع الفريق التقني.',
};