const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Sarajevo",
  hour: "2-digit",
  hourCycle: "h23",
});

export default {
  async scheduled(
    event: { scheduledTime: number },
    env: { APP_URL: string; REMINDER_WAKE_SECRET: string },
  ) {
    const hour = clock.format(event.scheduledTime);

    if (
      (hour !== "09" && hour !== "18") ||
      clock.format(Date.now()) !== hour ||
      Date.now() - event.scheduledTime >= 3_600_000
    ) {
      return;
    }

    const url = new URL("/resources/web-push/reminders", env.APP_URL);

    if (url.protocol !== "https:" || !env.REMINDER_WAKE_SECRET) {
      throw new Error("Invalid reminder configuration");
    }

    const result = await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + env.REMINDER_WAKE_SECRET },
      redirect: "error",
    });

    if (result.status !== 204) throw new Error("Reminder check failed (" + result.status + ")");
  },
};
