/** The apps whose own browser opens a shared link, as their user agents name them: Instagram, the Facebook family, X, TikTok, LinkedIn and Snapchat. */
const IN_APP = /Instagram|FBAN|FBAV|FB_IAB|Twitter|TikTok|musical_ly|Bytedance|LinkedInApp|Snapchat/;

/** The page is open in one of those apps' browsers, where a story cannot be saved or shared the way a browser does it. */
export const isInAppBrowser = (userAgent: string): boolean => IN_APP.test(userAgent);
