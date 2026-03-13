import axios from 'axios';
import * as cheerio from 'cheerio';

/**
 * Extracts titles from the deeply nested JSON object.
 */
function findTitles(data: any): string[] {
    const titles: string[] = [];
    
    function searchDict(d: any) {
        if (typeof d === 'object' && d !== null) {
            if ('titleText' in d && d.titleText && 'text' in d.titleText) {
                titles.push(d.titleText.text);
            }
            
            for (const key of Object.keys(d)) {
                searchDict(d[key]);
            }
        } else if (Array.isArray(d)) {
            for (const item of d) {
                searchDict(item);
            }
        }
    }

    searchDict(data);
    return Array.from(new Set(titles)); // Return unique titles
}

/**
 * Fetches an IMDB watchlist URL and returns an array of movie titles.
 */
export async function getWatchlistTitles(url: string): Promise<string[]> {
    try {
        const response = await axios.get(url, {
            headers: {
                "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9"
            }
        });
        
        const $ = cheerio.load(response.data);
        const scriptTag = $('#__NEXT_DATA__').html();
        
        if (!scriptTag) {
            throw new Error("Could not find __NEXT_DATA__ script tag in IMDB page.");
        }
        
        const data = JSON.parse(scriptTag);
        return findTitles(data);
    } catch (error) {
        console.error("Error fetching IMDB watchlist:", error);
        throw error;
    }
}
