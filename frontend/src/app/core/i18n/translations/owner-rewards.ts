export const OWNER_REWARDS_EN: Record<string, string> = {
  'ownerRewards.loading': 'Loading reward tiers',
  'ownerRewards.loadingMessage':
    'Please wait while we load the reward tiers.',
  'ownerRewards.notFound': 'Campaign not found',
  'ownerRewards.accessDenied': 'Access denied',
  'ownerRewards.loadError': 'Could not load reward tiers',
  'ownerRewards.retry': 'Retry',
  'ownerRewards.title': 'Reward tiers',
  'ownerRewards.refreshing': 'Refreshing reward tiers',
  'ownerRewards.add': 'Add reward tier',
  'ownerRewards.readOnly':
    'Reward tiers cannot be changed while the campaign status is {status}. Only Draft and Rejected campaigns can be edited.',
  'ownerRewards.limitMessage':
    'A campaign can have at most {max} reward tiers. Delete a tier to add another.',
  'ownerRewards.staleNote':
    'The list may be out of date, so adding, editing and deleting are disabled until it refreshes.',
  'ownerRewards.empty': 'No reward tiers yet',
  'ownerRewards.emptyMessage':
    'Reward tiers give backers something in return for a pledge. Add your first tier to get started.',
  'ownerRewards.minimum': 'Minimum amount:',
  'ownerRewards.claimed': '{count} claimed',
  'ownerRewards.maximum': 'Maximum claims:',
  'ownerRewards.unlimited': 'Unlimited',
  'ownerRewards.left': '({count} left)',
  'ownerRewards.claimedProgress': 'Claimed {count} of {limit}',
  'ownerRewards.claimedNote':
    'Backers have claimed this tier, so deleting it may be refused.',
  'ownerRewards.edit': 'Edit',
  'ownerRewards.delete': 'Delete',
  'ownerRewards.editAction': 'Edit {title}',
  'ownerRewards.deleteAction': 'Delete {title}',
  'ownerRewards.deleteTitle': 'Delete reward tier',
  'ownerRewards.deleteConfirm': 'Delete tier',
  'ownerRewards.newTitle': 'New reward tier',
  'ownerRewards.editTitle': 'Edit reward tier',
  'ownerRewards.deleteMessage':
    'Delete the reward tier "{title}"? This cannot be undone.',
  'ownerRewards.claimedDelete':
    'It already has {count} claimed, so the server may refuse to delete it.',
  'ownerRewards.dismiss': 'Dismiss',
  'ownerRewards.capReached':
    'This campaign now has {max} reward tiers, the maximum. Delete a tier before adding another.',
  'ownerRewards.claimedEdit':
    '{count} already claimed. Changes apply to this tier as it stands now; the server decides whether they are allowed.',
  'ownerRewards.fieldTitle': 'Title',
  'ownerRewards.description': 'Description',
  'ownerRewards.optional': '(optional)',
  'ownerRewards.minimumLabel': 'Minimum amount (USD)',
  'ownerRewards.minimumHint': 'Greater than zero. Up to 2 decimals.',
  'ownerRewards.maximumLabel': 'Maximum claims',
  'ownerRewards.maximumHint':
    'Leave blank for unlimited, or enter a whole number of 1 or more.',
  'ownerRewards.limitBelow':
    'This is lower than the {count} already claimed.',
  'ownerRewards.saving': 'Saving…',
  'ownerRewards.save': 'Save tier',
  'ownerRewards.cancel': 'Cancel',
  'ownerRewards.staleMessage':
    'The reward tiers could not be refreshed, so they may be out of date. Retry the refresh before making changes.',
  'ownerRewards.fixFields': 'Please fix the highlighted fields.',
  'ownerRewards.added': 'Reward tier added.',
  'ownerRewards.saved': 'Reward tier saved.',
  'ownerRewards.deleted': 'Reward tier deleted.',
  'ownerRewards.required': 'This field is required.',
  'ownerRewards.maxLength': 'Must be at most {max} characters.',
  'ownerRewards.monetary':
    'Minimum amount must have a valid monetary format (up to 2 decimal places).',
  'ownerRewards.integer':
    'Maximum claims must be a whole number. Leave it blank for unlimited.',
  'ownerRewards.positiveAmount':
    'Minimum amount must be greater than zero.',
  'ownerRewards.positiveLimit':
    'Maximum claims must be greater than zero. Leave it blank for unlimited.',
  'ownerRewards.maxLimit': 'Maximum claims cannot exceed {max}.',
  'ownerRewards.invalid': 'Invalid value.',
  'ownerRewards.refreshError': 'Could not refresh the reward tiers.',
  'ownerRewards.editingGone':
    'The reward tier you were editing no longer exists.',
  'ownerRewards.forbidden':
    'You are not allowed to view this campaign.',
  'ownerRewards.signIn':
    'Please sign in as a Campaign Owner to continue.',
  'ownerRewards.notFoundMessage': 'Campaign not found.',
};

export const OWNER_REWARDS_AR: Record<string, string> = {
  'ownerRewards.loading': 'جارٍ تحميل مستويات المكافآت',
  'ownerRewards.loadingMessage':
    'يرجى الانتظار أثناء تحميل مستويات المكافآت.',
  'ownerRewards.notFound': 'الحملة غير موجودة',
  'ownerRewards.accessDenied': 'الوصول غير مسموح',
  'ownerRewards.loadError': 'تعذّر تحميل مستويات المكافآت',
  'ownerRewards.retry': 'إعادة المحاولة',
  'ownerRewards.title': 'مستويات المكافآت',
  'ownerRewards.refreshing': 'جارٍ تحديث مستويات المكافآت',
  'ownerRewards.add': 'إضافة مستوى مكافأة',
  'ownerRewards.readOnly':
    'لا يمكن تغيير المكافآت عندما تكون حالة الحملة {status}. يمكن تعديل الحملات المسودة والمرفوضة فقط.',
  'ownerRewards.limitMessage':
    'يمكن أن تحتوي الحملة على {max} مستويات مكافآت كحد أقصى. احذف مستوى لإضافة آخر.',
  'ownerRewards.staleNote':
    'قد تكون القائمة غير محدّثة؛ الإضافة والتعديل والحذف متوقفة حتى ينجح تحديثها.',
  'ownerRewards.empty': 'لا توجد مستويات مكافآت بعد',
  'ownerRewards.emptyMessage':
    'تمنح المكافآت الداعمين شيئًا مقابل تبرعاتهم. أضف مستوى المكافأة الأول للبدء.',
  'ownerRewards.minimum': 'الحد الأدنى للمبلغ:',
  'ownerRewards.claimed': 'عدد المطالبات: {count}',
  'ownerRewards.maximum': 'الحد الأقصى للمطالبات:',
  'ownerRewards.unlimited': 'غير محدود',
  'ownerRewards.left': '(المتبقي: {count})',
  'ownerRewards.claimedProgress': 'المطالبات: {count} من أصل {limit}',
  'ownerRewards.claimedNote':
    'طالب داعمون بهذه المكافأة، لذلك قد يرفض الخادم حذفها.',
  'ownerRewards.edit': 'تعديل',
  'ownerRewards.delete': 'حذف',
  'ownerRewards.editAction': 'تعديل {title}',
  'ownerRewards.deleteAction': 'حذف {title}',
  'ownerRewards.deleteTitle': 'حذف مستوى المكافأة',
  'ownerRewards.deleteConfirm': 'حذف المكافأة',
  'ownerRewards.newTitle': 'مستوى مكافأة جديد',
  'ownerRewards.editTitle': 'تعديل مستوى المكافأة',
  'ownerRewards.deleteMessage':
    'هل تريد حذف مستوى المكافأة "{title}"؟ لا يمكن التراجع عن هذا الإجراء.',
  'ownerRewards.claimedDelete':
    'توجد بالفعل {count} مطالبات بهذه المكافأة، لذلك قد يرفض الخادم حذفها.',
  'ownerRewards.dismiss': 'إغلاق',
  'ownerRewards.capReached':
    'أصبحت الحملة تحتوي على {max} مستويات مكافآت، وهو الحد الأقصى. احذف مستوى قبل إضافة آخر.',
  'ownerRewards.claimedEdit':
    'توجد بالفعل {count} مطالبات. تُطبّق التغييرات على المستوى بحالته الحالية، ويحدّد الخادم ما إذا كانت مسموحة.',
  'ownerRewards.fieldTitle': 'العنوان',
  'ownerRewards.description': 'الوصف',
  'ownerRewards.optional': '(اختياري)',
  'ownerRewards.minimumLabel': 'الحد الأدنى للمبلغ (USD)',
  'ownerRewards.minimumHint': 'أكبر من صفر وبحد أقصى منزلتين عشريتين.',
  'ownerRewards.maximumLabel': 'الحد الأقصى للمطالبات',
  'ownerRewards.maximumHint':
    'اتركه فارغًا ليكون غير محدود، أو أدخل عددًا صحيحًا لا يقل عن 1.',
  'ownerRewards.limitBelow':
    'هذا الحد أقل من عدد المطالبات الحالية البالغ {count}.',
  'ownerRewards.saving': 'جارٍ الحفظ…',
  'ownerRewards.save': 'حفظ المكافأة',
  'ownerRewards.cancel': 'إلغاء',
  'ownerRewards.staleMessage':
    'تعذّر تحديث مستويات المكافآت، وقد تكون البيانات غير محدّثة. أعد المحاولة قبل إجراء تغييرات.',
  'ownerRewards.fixFields': 'يرجى تصحيح الحقول المحددة.',
  'ownerRewards.added': 'تمت إضافة مستوى المكافأة.',
  'ownerRewards.saved': 'تم حفظ مستوى المكافأة.',
  'ownerRewards.deleted': 'تم حذف مستوى المكافأة.',
  'ownerRewards.required': 'هذا الحقل مطلوب.',
  'ownerRewards.maxLength': 'الحد الأقصى {max} حرفًا.',
  'ownerRewards.monetary':
    'يجب إدخال الحد الأدنى للمبلغ بصيغة مالية صحيحة وبحد أقصى منزلتين عشريتين.',
  'ownerRewards.integer':
    'يجب أن يكون الحد الأقصى للمطالبات عددًا صحيحًا. اتركه فارغًا ليكون غير محدود.',
  'ownerRewards.positiveAmount': 'يجب أن يكون الحد الأدنى للمبلغ أكبر من صفر.',
  'ownerRewards.positiveLimit':
    'يجب أن يكون الحد الأقصى للمطالبات أكبر من صفر. اتركه فارغًا ليكون غير محدود.',
  'ownerRewards.maxLimit': 'لا يمكن أن يتجاوز الحد الأقصى للمطالبات {max}.',
  'ownerRewards.invalid': 'القيمة غير صالحة.',
  'ownerRewards.refreshError': 'تعذّر تحديث مستويات المكافآت.',
  'ownerRewards.editingGone': 'مستوى المكافأة الذي كنت تعدّله لم يعد موجودًا.',
  'ownerRewards.forbidden': 'غير مسموح لك بعرض هذه الحملة.',
  'ownerRewards.signIn': 'يرجى تسجيل الدخول كصاحب حملة للمتابعة.',
  'ownerRewards.notFoundMessage': 'الحملة غير موجودة.',
};