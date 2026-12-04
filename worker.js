if (email) {
      await sendResendEmail(env, {
        to: email,
        subject: "Preferred Outcomes — Private Onboarding Portal",
        html: `
          <div style="background:#FAF9F6;padding:32px 16px;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:#141413;">
            <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #E5E2DC;padding:32px 36px;">
              <div style="border-bottom:2px solid #14362B;padding-bottom:14px;margin-bottom:24px;">
                <div style="font-family:'Courier New',monospace;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#14362B;">PREFERRED OUTCOMES // INTELLIGENCE DESK</div>
                <h1 style="font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#14362B;margin:8px 0 0;">Desk Provisioned — Lock Your Targets</h1>
              </div>
              <p style="font-size:15px;line-height:1.65;margin:0 0 16px;">Your engagement with Preferred Outcomes has been cleared and your isolated workspace is provisioned.</p>
              <p style="font-size:15px;line-height:1.65;margin:0 0 24px;">Use the private portal below to submit your exact target/branch URL, Google Business Profile name, target market, and competitor watchlist. Automated collection and dual-model verification begin immediately upon submission.</p>
              <a href="${siteUrl}/onboard/?session_id=${session.id}" style="display:inline-block;background:#14362B;color:#FAF9F6;text-decoration:none;padding:13px 24px;font-size:14px;font-weight:600;border-radius:2px;">Open Private Onboarding Portal &rarr;</a>
              <div style="margin-top:28px;padding-top:16px;border-top:1px solid #E5E2DC;font-size:12px;color:#5C5B57;line-height:1.5;">
                <strong style="color:#141413;text-transform:uppercase;letter-spacing:0.8px;font-size:10px;">Confidentiality Covenant</strong><br/>
                All submitted targets, watchlists, and resulting dossiers are held in strict confidence and never shared or cross-referenced.
              </div>
            </div>
          </div>
        `
      });
    }
