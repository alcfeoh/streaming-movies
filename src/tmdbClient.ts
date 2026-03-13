import axios from 'axios';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

export interface StreamingProvider {
    provider_name: string;
    provider_id: number;
}

export interface StreamingInfo {
    title: string;
    tmdbId?: number;
    found: boolean;
    providers: StreamingProvider[];
}

export class TmdbClient {
    private apiKey: string;
    
    constructor(apiKey: string) {
        this.apiKey = apiKey;
    }
    
    /**
     * Searches for a movie or TV show by title.
     * Returns the TMDB ID and media_type if found, null otherwise.
     */
    async searchMulti(title: string): Promise<{id: number, media_type: string} | null> {
        try {
            const response = await axios.get(`${TMDB_BASE_URL}/search/multi`, {
                params: {
                    api_key: this.apiKey,
                    query: title,
                    language: 'fr-FR' 
                }
            });
            
            const results = response.data.results;
            const validResults = results.filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv');
            if (validResults.length > 0) {
                // Heuristic: Return the first/most popular result
                return { id: validResults[0].id, media_type: validResults[0].media_type };
            }
            return null;
        } catch (error) {
            console.error(`Error searching TMDB for "${title}":`, error);
            return null;
        }
    }
    
    /**
     * Gets the streaming providers (flatrate) for a given movie/tv ID in a specific region (default FR).
     */
    async getWatchProviders(id: number, mediaType: string, region: string = 'FR'): Promise<StreamingProvider[]> {
        try {
            const response = await axios.get(`${TMDB_BASE_URL}/${mediaType}/${id}/watch/providers`, {
                params: {
                    api_key: this.apiKey
                }
            });
            
            const results = response.data.results;
            if (results && results[region] && results[region].flatrate) {
                return results[region].flatrate; // flatrate usually means free on streaming subscription
            }
            return [];
        } catch (error) {
            console.error(`Error fetching providers for ID ${id}:`, error);
            return [];
        }
    }
    
    /**
     * Complete flow: Search for a movie/tv show and get its streaming availability.
     */
    async checkMovieStreaming(title: string, region: string = 'FR'): Promise<StreamingInfo> {
        const result = await this.searchMulti(title);
        if (!result) {
            return { title, found: false, providers: [] };
        }
        
        const providers = await this.getWatchProviders(result.id, result.media_type, region);
        return {
            title,
            tmdbId: result.id,
            found: true,
            providers
        };
    }
}
