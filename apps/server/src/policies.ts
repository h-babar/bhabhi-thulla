import type {Express} from "express";
const email="engr.hamza080@gmail.com";
const pages={
 privacy:["Privacy policy",
 ["Who runs the game","Hamza Babar operates Bhabhi Thulla. Contact "+email+" about privacy, corrections or deletion."],
 ["Information we use","Google sign-in through Firebase gives us your account ID, email, display name and optional profile picture. The game uses player names, avatars, preferences, match records, rankings, achievements, coin transactions, groups, friends, invites, support requests and moderation reports to run the service and prevent abuse."],
 ["Optional rewarded ads","Signed-in adults may choose to watch Google AdMob ads for virtual coins. Google may use device identifiers, IP address, app interactions and diagnostics to serve ads, measure performance and prevent fraud. We send a random ticket for reward verification and retain tickets for up to seven days during normal use. Review available consent choices in Settings. See https://policies.google.com/technologies/partner-sites."],
 ["Online play","Other players may see your profile, ranking, country if selected, results and table messages. Public matches may be watched. Voice is optional and uses WebRTC. Other participants can hear you when your microphone is active. Network connections may expose IP addresses to peers. Do not share personal information."],
 ["Storage and providers","We use Firebase for identity, Render for hosting and Neon PostgreSQL for progress in the United States. Expo may process push tokens if notifications are enabled. Servers process IP addresses and request metadata for operation and security. Optional error reports send an error category and fingerprint. If enabled in a future Firebase build, Crashlytics also processes crash details and device identifiers with permission. We do not sell player data or offer real-money prizes."],
 ["Age and choices","This release is intended for ages 13 and up. Teen mode in the Android app offers offline play only. The age band is stored locally. Players under 13 may not use the game. Do not enter a false age. Contact us if a child has provided personal information."],
 ["Retention and your rights","Account records are retained while your account is in use. Use Settings → Privacy & account for deletion or the deletion page below. Other players’ match histories, security records and reports may remain where necessary for safety or legal obligations. Recovery history rotates over seven days of changes. Encrypted offline backups rotate over 14 successful backups. Contact us to request access, correction or review. You may also contact your local privacy regulator."]],
 terms:["Terms of play",
 ["Eligibility","Use the game only where lawful and if you are at least 13. Minors need permission from a parent or guardian. Online play and virtual stakes in the Android app are for adults 18 and older."],
 ["Virtual items","Coins, rewards, titles and cosmetics are game items only. They cannot be exchanged for cash, sold, transferred for value or redeemed for real-world prizes. Stakes can be lost. Check the amount before joining. There are no cash wagers or payouts."],
 ["Fair competition","Use one legitimate identity. No automation, collusion, intentional losses, farming, impersonation, sale of accounts or tampering. Bots may temporarily take disconnected seats. Interrupted games may resume or unresolved stakes may be refunded."],
 ["Enforcement","Follow the community guidelines. Reports and suspicious patterns may be reviewed. Violations can result in warnings or restrictions. Appeal to "+email+". Your statutory rights are unaffected."]],
 community:["Community guidelines",
 ["Respect the table","No threats, hate speech, harassment, sexual content, exploitation of children, scams, spam, malicious links, doxxing or offensive names and avatars. Never solicit personal details or money."],
 ["Take action","Mute voice at the table, block a player in Friends or report them through Settings. Include a username, approximate time and room code in a support request. Do not send private documents or passwords. For urgent safety concerns contact local authorities."],
 ["Review","Hamza Babar reviews reports and can issue warnings and suspensions. Report child safety concerns or appeal a moderation decision at "+email+"."]],
 "delete-account":["Delete your account",
 ["From the Android app","Finish your matches, sign out and sign in again with Google. Open Settings → Privacy & account → Delete account. Type DELETE and confirm. This removes your game profile, coins, achievements, friends, purchases and ranking. It does not delete your Google account."],
 ["Without the app","Email "+email+" from your registered address with the subject Delete Bhabhi Thulla account. Include your player name. We will verify your request before removal. Never send a password or verification code."],
 ["What remains","Shared match history and necessary security reports can remain. Recovery copies rotate as described in our privacy policy. For a local guest profile, clear the app’s storage in Android settings."]]
} as const;
export function policyPages(app:Express){
 app.get("/app-ads.txt",(_req,res)=>{res.type("text/plain").send("google.com, pub-4721828189587788, DIRECT, f08c47fec0942fa0\n")});
 for(const [path,[title,...sections]] of Object.entries(pages)){
  app.get("/"+path,(_req,res)=>{
   res.set("Content-Security-Policy","default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
   res.type("html").send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | Bhabhi Thulla</title>
   <style>body{background:#071922;color:#e4f2f2;font:17px/1.65 system-ui;margin:0}main{max-width:740px;margin:auto;padding:5vw}a,small{color:#ffdb92}a{display:inline-block;padding:8px 14px 8px 0}h1{font: bold clamp(34px,6vw,56px) Georgia;color:#fff2cf}h2{font-size:21px;color:#86e4ca}section{border-top:1px solid #32505a;padding:8px 0}small{letter-spacing:2px}</style>
   <main><small>♠ BHABHI THULLA · PLAYER CARE</small><h1>${title}</h1>
   ${sections.map(([head,body])=>"<section><h2>"+head+"</h2><p>"+body+"</p></section>").join("")}
   <a href="mailto:${email}?subject=${path==="delete-account"?"Delete%20Bhabhi%20Thulla%20account":"Bhabhi%20Thulla%20support"}">${path==="delete-account"?"Request deletion by email":"Contact support"}</a>
   <nav>${Object.entries(pages).map(([key,[label]])=>'<a href="/'+key+'">'+label+'</a>').join("")}</nav><p>Hamza Babar · Version 7.6</p></main></html>`);
  });
 }
}
