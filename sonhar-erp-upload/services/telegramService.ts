export const sendTelegramNotification = async (message: string) => {
  try {
    const response = await fetch("/api/telegram/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Erro ao enviar notificação");
    }

    return { success: true, data };
  } catch (error: any) {
    console.error("Telegram Service Error:", error);
    return { success: false, error: error.message };
  }
};
