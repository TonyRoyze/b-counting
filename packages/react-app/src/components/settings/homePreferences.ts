export interface HomePreferences {
  accountOrder: "created" | "name";
  showAccountCount: boolean;
  compactAccounts: boolean;
  saveNotifications: boolean;
  reduceMotion: boolean;
}

export const defaultHomePreferences: HomePreferences = {
  accountOrder: "created",
  showAccountCount: true,
  compactAccounts: false,
  saveNotifications: true,
  reduceMotion: false,
};
