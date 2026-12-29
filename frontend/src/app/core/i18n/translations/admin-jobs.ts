export const ADMIN_JOBS_EN: Record<string, string> = {
  'jobs.heading': 'Available jobs',
  'jobs.description':
    'Manually trigger recurring admin jobs. A successful request only queues the job (HTTP 202); Hangfire runs it a moment later.',
  'jobs.trigger': 'Trigger',
  'jobs.queuing': 'Queuing…',
  'jobs.queueError': 'Failed to queue job.',
  'jobs.queued':
    'Job "{name}" queued. It will run shortly.',

  'jobs.close-ended-campaigns.title': 'Close ended campaigns',
  'jobs.close-ended-campaigns.description':
    'Marks campaigns whose end date has passed as Closed and runs the related settlement flow.',

  'jobs.ending-soon.title': 'Ending-soon notifications',
  'jobs.ending-soon.description':
    'Sends reminder notifications to backers and owners of campaigns that end soon.',

  'jobs.cleanup-pending-pledges.title': 'Cleanup pending pledges',
  'jobs.cleanup-pending-pledges.description':
    'Releases expired pending pledges that never completed payment authorization.',
};

export const ADMIN_JOBS_AR: Record<string, string> = {
  'jobs.heading': 'المهام المتاحة',
  'jobs.description':
    'تشغيل المهام الإدارية الدورية يدويًا. نجاح الطلب يعني إضافة المهمة إلى قائمة الانتظار فقط (HTTP 202)، ثم ينفّذها Hangfire لاحقًا.',
  'jobs.trigger': 'تشغيل',
  'jobs.queuing': 'جارٍ الإضافة إلى قائمة الانتظار…',
  'jobs.queueError': 'تعذّرت إضافة المهمة إلى قائمة الانتظار.',
  'jobs.queued':
    'أُضيفت مهمة "{name}" إلى قائمة الانتظار، وسيبدأ تنفيذها قريبًا.',

  'jobs.close-ended-campaigns.title': 'إغلاق الحملات المنتهية',
  'jobs.close-ended-campaigns.description':
    'إغلاق الحملات التي تجاوزت تاريخ انتهائها وتشغيل إجراءات التسوية المرتبطة بها.',

  'jobs.ending-soon.title': 'إشعارات قرب انتهاء الحملات',
  'jobs.ending-soon.description':
    'إرسال إشعارات تذكيرية إلى الداعمين وأصحاب الحملات التي تنتهي قريبًا.',

  'jobs.cleanup-pending-pledges.title': 'تنظيف التبرعات المعلّقة',
  'jobs.cleanup-pending-pledges.description':
    'تحرير التبرعات المعلّقة التي انتهت صلاحيتها دون إكمال تفويض الدفع.',
};