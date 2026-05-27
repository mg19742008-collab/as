import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

// Minimal platforms - API only for fast response
const PLATFORMS = [
  { name: "GitHub", url: (u: string) => `https://github.com/${u}`, icon: "github", category: "developer" },
  { name: "GitLab", url: (u: string) => `https://gitlab.com/${u}`, icon: "gitlab", category: "developer" },
  { name: "Reddit", url: (u: string) => `https://www.reddit.com/user/${u}`, icon: "reddit", category: "social" },
  { name: "Twitter/X", url: (u: string) => `https://x.com/${u}`, icon: "twitter", category: "social" },
  { name: "Instagram", url: (u: string) => `https://instagram.com/${u}`, icon: "instagram", category: "social" },
  { name: "TikTok", url: (u: string) => `https://www.tiktok.com/@${u}`, icon: "tiktok", category: "social" },
  { name: "Twitch", url: (u: string) => `https://twitch.tv/${u}`, icon: "twitch", category: "streaming" },
  { name: "YouTube", url: (u: string) => `https://youtube.com/@${u}`, icon: "youtube", category: "streaming" },
  { name: "Telegram", url: (u: string) => `https://t.me/${u}`, icon: "telegram", category: "messaging" },
  { name: "SoundCloud", url: (u: string) => `https://soundcloud.com/${u}`, icon: "soundcloud", category: "music" },
  { name: "Medium", url: (u: string) => `https://medium.com/@${u}`, icon: "medium", category: "blogging" },
  { name: "DeviantArt", url: (u: string) => `https://deviantart.com/${u}`, icon: "deviantart", category: "art" },
  { name: "Pinterest", url: (u: string) => `https://pinterest.com/${u}`, icon: "pinterest", category: "social" },
  { name: "Keybase", url: (u: string) => `https://keybase.io/${u}`, icon: "keybase", category: "professional" },
  { name: "Gravatar", url: (u: string) => `https://gravatar.com/${u}`, icon: "gravatar", category: "professional" },
  { name: "PayPal", url: (u: string) => `https://paypal.me/${u}`, icon: "paypal", category: "other" },
  { name: "Patreon", url: (u: string) => `https://patreon.com/${u}`, icon: "patreon", category: "other" },
  { name: "Linktree", url: (u: string) => `https://linktr.ee/${u}`, icon: "linktree", category: "other" },
];

interface Profile {
  platform: string;
  icon: string;
  url: string;
  username: string;
  exists: boolean;
  category?: string;
}

async function checkGitHub(username: string): Promise<{ exists: boolean; data?: Record<string, unknown> }> {
  try {
    const res = await fetch(`https://api.github.com/users/${username}`, {
      headers: { "Accept": "application/vnd.github.v3+json", "User-Agent": "SearchX/1.0" },
    });
    if (res.ok) {
      const gh = await res.json();
      return {
        exists: true,
        data: {
          login: gh.login,
          name: gh.name,
          bio: gh.bio,
          avatar: gh.avatar_url,
          followers: gh.followers,
          repos: gh.public_repos,
          location: gh.location,
        },
      };
    }
    return { exists: false };
  } catch {
    return { exists: false };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const username = url.searchParams.get("username") || url.pathname.split("/").pop();

    if (!username) {
      return new Response(JSON.stringify({ error: "Username required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const clean = username.replace(/[^a-zA-Z0-9_.-]/g, "").toLowerCase();

    // Check GitHub API for extra data
    const githubCheck = await checkGitHub(clean);

    const profiles: Profile[] = [];
    let githubData = null;

    if (githubCheck.exists) {
      const ghPlatform = PLATFORMS.find(p => p.name === "GitHub");
      if (ghPlatform) {
        profiles.push({
          platform: "GitHub",
          icon: "github",
          url: ghPlatform.url(clean),
          username: clean,
          exists: true,
          category: "developer",
        });
      }
      githubData = githubCheck.data;
    }

    // Quick platform presence check (only 8 platforms, 3 second timeout each)
    const quickPlatforms = PLATFORMS.filter(p => p.name !== "GitHub").slice(0, 8);

    const results = await Promise.all(
      quickPlatforms.map(async (p) => {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 3000);

          const res = await fetch(p.url(clean), {
            method: "HEAD",
            redirect: "follow",
            signal: controller.signal,
          });

          clearTimeout(timeoutId);
          return { platform: p, exists: res.ok || res.status === 403 };
        } catch {
          return { platform: p, exists: false };
        }
      })
    );

    for (const { platform: p, exists } of results) {
      if (exists) {
        profiles.push({
          platform: p.name,
          icon: p.icon,
          url: p.url(clean),
          username: clean,
          exists: true,
          category: p.category,
        });
      }
    }

    const result = {
      username: clean,
      profiles,
      github: githubData,
      timestamp: new Date().toISOString(),
      summary: {
        totalFound: profiles.length,
        platformsFound: profiles.map(p => p.platform),
      },
    };

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Failed to lookup username" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
