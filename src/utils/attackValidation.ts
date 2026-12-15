export const validateAllThreeShipsFishing = (ships: any[]): { allowed: boolean; message: string } => {
  const activeShips = (ships || []).filter((s) => s.exists !== false);
  if (activeShips.length < 3) {
    return {
      allowed: false,
      message: '⚠️ لا يمكنك الهجوم إلا إذا كانت لديك 3 سفن نشطة في الأسطول وجميعها تصيد!',
    };
  }

  const allFishing = activeShips.every((s) => s.status === 'fishing');
  if (!allFishing) {
    return {
      allowed: false,
      message: '⚠️ يجب أن تكون سفن أسطولك الثلاث في وضع الصيد حالياً لتتمكن من شن هجوم على موانئ الآخرين!',
    };
  }

  return { allowed: true, message: '' };
};
