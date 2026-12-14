import * as cheerio from 'cheerio';
import { AnimeScraper, AnimeEpisode, ScraperInfo, VideoSource } from './types';
import { followDomain } from './domain';

/** Anime-Sama's address: it moves (.to → .tv in December 2026), followed automatically. */
export const animeSamaDomain = followDomain('https://anime-sama.tv', /https?:\/\/(?:www\.)?anime-sama\.[a-z]{2,}/);

export class AnimeSamaScraper implements AnimeScraper {
  info: ScraperInfo = {
    name: 'Anime-Sama',
    baseUrl: 'https://anime-sama.tv',
    lang: ['fr', 'vostfr'],
  };

  private getHeaders(referer?: string) {
    return {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'Referer': referer || `${this.info.baseUrl}/catalogue/`,
      'Accept': 'application/json, text/javascript, */*; q=0.01'
    };
  }

  async search(query: string) {
    try {
      let base = await animeSamaDomain.origin();
      const searchAt = (b: string) => fetch(`${b}/catalogue/fragment.php?search=${encodeURIComponent(query)}`, { headers: this.getHeaders(`${b}/catalogue/`) });
      let response = await searchAt(base);
      // Sent elsewhere or refused: the site may have just moved.
      if (response.redirected || !response.ok) {
        const moved = await animeSamaDomain.recheck();
        if (moved !== base) response = await searchAt((base = moved));
      }
      this.info.baseUrl = base;
      const data = await response.json();
      
      if (!data || !data.liste) return [];

      const $ = cheerio.load(data.liste);
      const results: { title: string; url: string; poster?: string }[] = [];

      $('.as-carte, .catalog-card').each((_, el) => {
        const a = $(el).find('a').first();
        const title = $(el).attr('data-nom') || $(el).find('.as-carte-titre, .card-title').text().trim();
        let href = $(el).attr('data-url') || a.attr('href');
        const poster = $(el).attr('data-img') || $(el).find('img').attr('src');
        
        if (title && href) {
          if (!href.startsWith('http')) {
            href = `${base}${href.startsWith('/') ? '' : '/'}${href}`;
          }
          results.push({
            title: title.trim(),
            url: href,
            poster
          });
        }
      });

      return results;
    } catch (e) {
      console.error('AnimeSama search error:', e);
      return [];
    }
  }

  /**
   * `saison1/vostfr` → `saison1/vf` (then vf1, vf2) for VF, or the reverse: the first variant whose
   * season page actually has episodes. null when the language doesn't exist for that season.
   */
  private async findLanguageVariant(animeUrl: string, path: string, lang: 'vf' | 'vostfr'): Promise<string | null> {
    const base = path.replace(/\/(vostfr|vf\d*)\/?$/i, '');
    if (base === path) return null;
    const variants = lang === 'vf' ? ['vf', 'vf1', 'vf2'] : ['vostfr'];
    for (const v of variants) {
      const candidate = `${base}/${v}`;
      try {
        const res = await fetch(`${animeUrl}/${candidate}/`.replace(/([^:])\/\//g, '$1/'), {
          headers: this.getHeaders(animeUrl),
          signal: AbortSignal.timeout(6000),
        });
        if (res.ok && /eps1|epsJeton|episodes\.js/.test(await res.text())) return candidate;
      } catch {
        /* try the next variant */
      }
    }
    return null;
  }

  async getEpisodes(animeUrl: string, lang: 'vf' | 'vostfr' = 'vostfr', season?: number, title?: string): Promise<AnimeEpisode[]> {
    try {
      await animeSamaDomain.origin();
      animeUrl = animeSamaDomain.rewrite(animeUrl);
      const response = await fetch(animeUrl, { headers: this.getHeaders(animeUrl) });
      const html = await response.text();

      // Extract all panneauAnime calls: panneauAnime("Saison 1", "saison1/vf")
      const panels: { label: string; path: string }[] = [];
      const panelRegex = /panneauAnime\(\s*["']([^"']*)["']\s*,\s*["']([^"']*)["']\s*\)/g;
      let pMatch;
      while ((pMatch = panelRegex.exec(html)) !== null) {
        const label = pMatch[1].trim();
        const path = pMatch[2].trim();
        if (path && path !== 'url' && label !== 'nom' && !path.includes('nom') && !path.startsWith('http')) {
          panels.push({ label, path });
        }
      }

      let episodesPath = '';

      if (panels.length > 0) {
        const targetLang = lang === 'vf' ? 'vf' : 'vostfr';
        const otherLang = targetLang === 'vf' ? 'vostfr' : 'vf';

        const matchSeason = (p: { label: string; path: string }, sNum: number) => {
          const l = p.label.toLowerCase();
          const path = p.path.toLowerCase();
          const sStr = String(sNum);
          const sPad = sNum < 10 ? `0${sNum}` : sStr;

          // Special case: "Le Monde Merveilleusement Bizarre de Gumball" (saison1hs)
          if (title && (title.toLowerCase().includes('bizarre') || title.toLowerCase().includes('weird'))) {
            return path.includes('saison1hs') || l.includes('bizarre');
          }

          // Special case: Gumball season 7 is "Le Monde Merveilleusement Bizarre de Gumball" (saison1hs)
          if (sNum === 7 && (animeUrl.includes('gumball') || l.includes('bizarre') || path.includes('saison1hs'))) {
            return path.includes('saison1hs') || l.includes('bizarre');
          }

          // Avoid matching "saison1hs" when searching for season 1
          if (sNum === 1 && (path.includes('saison1hs') || l.includes('bizarre'))) {
            return false;
          }

          return (
            path.includes(`saison${sStr}`) ||
            path.includes(`saison${sPad}`) ||
            path.includes(`saison_${sStr}`) ||
            path.includes(`s${sStr}`) ||
            l.includes(`saison ${sStr}`) ||
            l.includes(`saison ${sPad}`)
          );
        };

        if (season) {
          // 1. Try matching season AND requested language
          const best = panels.find((p) => matchSeason(p, season) && p.path.toLowerCase().includes(targetLang));
          if (best) {
            episodesPath = best.path;
          } else {
            const seasonPanel = panels.find((p) => matchSeason(p, season));
            if (seasonPanel) {
              // 2. Anime-Sama only lists one language per season (« saison1/vostfr ») and reaches the
              // other one through its language picker: « saison1/vf » (or vf1, vf2…) exists without
              // being listed. Probe it before settling for the other language.
              const swapped = await this.findLanguageVariant(animeUrl, seasonPanel.path, targetLang);
              // 3. Really only in the other language (cartoons often only have VF).
              episodesPath = swapped ?? seasonPanel.path;
            }
          }
        }

        if (!episodesPath) {
          // 3. Try requested language in any panel
          const byLang = panels.find((p) => p.path.toLowerCase().includes(targetLang));
          if (byLang) {
            episodesPath = byLang.path;
          } else {
            // 4. Try other language
            const byOtherLang = panels.find((p) => p.path.toLowerCase().includes(otherLang));
            if (byOtherLang) {
              episodesPath = byOtherLang.path;
            } else if (panels.length > 0) {
              episodesPath = panels[0].path;
            }
          }
        }
      }

      if (!episodesPath) return [];

      const seasonUrl = `${animeUrl}/${episodesPath}/`.replace(/([^:])\/\//g, '$1/');
      let epsJs = '';
      let jeton = '';

      // Try fetching season page directly (since Anime-Sama now inlines eps1, eps2... in the HTML)
      try {
        const seasonResponse = await fetch(seasonUrl, { headers: this.getHeaders(animeUrl) });
        if (seasonResponse.ok) {
          const seasonHtml = await seasonResponse.text();
          const jetonMatch = seasonHtml.match(/var\s+epsJeton\s*=\s*["']([^"']+)["']/);
          if (jetonMatch) jeton = jetonMatch[1];
          if (seasonHtml.includes('eps1')) {
            epsJs = seasonHtml;
          }
        }
      } catch (err) {
        console.warn('AnimeSama season page fetch error:', err);
      }

      // Fallback: try fetching episodes.js if not found in season HTML
      if (!epsJs) {
        let epsJsUrl = `${animeUrl}/${episodesPath}/episodes.js`.replace(/([^:])\/\//g, '$1/');
        try {
          let epsResponse = await fetch(epsJsUrl, { headers: this.getHeaders(animeUrl) });
          if (!epsResponse.ok) {
            epsJsUrl = `${animeUrl}/episodes.js`.replace(/([^:])\/\//g, '$1/');
            epsResponse = await fetch(epsJsUrl, { headers: this.getHeaders(animeUrl) });
          }
          if (epsResponse.ok) {
            epsJs = await epsResponse.text();
          }
        } catch (err) {
          console.warn('AnimeSama episodes.js fetch error:', err);
        }
      }

      if (!epsJs) return [];

      // parse var eps1, eps2, etc. Supporting both http URLs and lien:XXXXX tokens
      const extractEps = (matchVar: string) => {
        const match = epsJs.match(new RegExp(`var\\s+${matchVar}\\s*=\\s*\\[([\\s\\S]*?)\\];`));
        if (!match || !match[1]) return [];
        return match[1]
          .split(',')
          .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
          .filter((s) => s.startsWith('http') || s.startsWith('lien:'));
      };

      const eps1 = extractEps('eps1');
      const eps2 = extractEps('eps2');
      const eps3 = extractEps('eps3');
      const eps4 = extractEps('eps4');
      const eps5 = extractEps('eps5');

      const episodes: AnimeEpisode[] = [];
      const maxEps = Math.max(eps1.length, eps2.length, eps3.length, eps4.length, eps5.length);

      for (let i = 0; i < maxEps; i++) {
        const players: string[] = [];
        if (eps1[i]) players.push(eps1[i]);
        if (eps2[i]) players.push(eps2[i]);
        if (eps3[i]) players.push(eps3[i]);
        if (eps4[i]) players.push(eps4[i]);
        if (eps5[i]) players.push(eps5[i]);

        if (players.length > 0) {
          episodes.push({
            number: i + 1,
            url: JSON.stringify({
              players,
              jeton,
              seasonUrl,
            }),
            title: `Épisode ${i + 1}`,
          });
        }
      }

      return episodes;
    } catch (e) {
      console.error('AnimeSama getEpisodes error:', e);
      return [];
    }
  }

  async resolveVideo(episodeUrl: string): Promise<VideoSource[]> {
    try {
      let players: string[] = [];
      let jeton = '';
      let seasonUrl = '';

      try {
        const parsed = JSON.parse(episodeUrl);
        if (Array.isArray(parsed)) {
          players = parsed;
        } else if (parsed && typeof parsed === 'object') {
          players = Array.isArray(parsed.players) ? parsed.players : [];
          jeton = parsed.jeton || '';
          seasonUrl = parsed.seasonUrl || '';
        }
      } catch {
        players = [episodeUrl];
      }

      const base = await animeSamaDomain.origin();
      if (seasonUrl) seasonUrl = animeSamaDomain.rewrite(seasonUrl);
      // Resolve any lien:XXXXX tokens to their final host URLs
      const resolvedUrls = await Promise.all(
        players.map(async (u) => {
          if (u.startsWith('lien:')) {
            const lienId = u.slice(5);
            try {
              const res = await fetch(`${base}/api/lien.php?j=${encodeURIComponent(jeton)}&l=${lienId}`, {
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                  'Referer': seasonUrl || `${base}/`,
                  'Accept': 'application/json',
                },
                signal: AbortSignal.timeout(6000),
              });
              if (res.ok) {
                const data = await res.json();
                if (data && data.u && typeof data.u === 'string') {
                  return data.u;
                }
              }
            } catch (err) {
              console.warn(`[AnimeSama] Failed to resolve lien ${lienId}:`, err);
            }
            return null;
          }
          return u;
        })
      );

      const validUrls = resolvedUrls.filter((u): u is string => Boolean(u && u.startsWith('http')));

      // Sort to prioritize stable and responsive players
      const scoreUrl = (url: string) => {
        if (url.includes('vk.')) return 10;
        if (url.includes('ansembed')) return 9;
        if (url.includes('sendvid')) return 8;
        if (url.includes('uqload')) return 7;
        if (url.includes('susanexpectcare') || url.includes('streamwish')) return 6;
        if (url.includes('oneupload')) return 4;
        if (url.includes('lpayer')) return 3;
        if (url.includes('sibnet')) return 2;
        return 5;
      };

      const sortedUrls = [...validUrls].sort((a, b) => scoreUrl(b) - scoreUrl(a));

      const resolvedSources: VideoSource[] = [];

      for (const u of sortedUrls) {
        let name = 'Lecteur';
        if (u.includes('vk.')) name = 'VK';
        else if (u.includes('ansembed')) name = 'Ansembed';
        else if (u.includes('sendvid')) name = 'Sendvid';
        else if (u.includes('uqload')) name = 'Uqload';
        else if (u.includes('susanexpectcare') || u.includes('streamwish')) name = 'Streamwish';
        else if (u.includes('sibnet')) name = 'Sibnet';
        else if (u.includes('oneupload')) name = 'Oneupload';
        else if (u.includes('lpayer')) name = 'Lpayer';

        // Embed URL as reliable iframe playback source
        resolvedSources.push({
          url: u,
          quality: name,
          type: 'iframe',
        });
      }

      return resolvedSources.length > 0
        ? resolvedSources
        : [
            {
              url: episodeUrl,
              quality: 'Auto',
              type: 'iframe',
            },
          ];
    } catch {
      return [
        {
          url: episodeUrl,
          quality: 'Auto',
          type: 'iframe',
        },
      ];
    }
  }
}
