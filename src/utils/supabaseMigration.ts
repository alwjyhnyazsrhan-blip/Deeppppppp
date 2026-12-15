/**
 * تم إيقاف الاعتماد على localStorage بالكامل؛ جميع البيانات تُقرأ وتُكتب مباشرة عبر Supabase.
 */
export async function migrateLocalDataToSupabase(_currentUserUid?: string): Promise<{ success: boolean; message: string }> {
  return {
    success: true,
    message: 'اللعبة تعمل حالياً بالاتصال المباشر مع Supabase دون استخدام التخزين المحلي.',
  };
}
