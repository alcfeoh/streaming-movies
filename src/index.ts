import { getWatchlistTitles } from './imdbScraper';
import { TmdbClient } from './tmdbClient';
import * as dotenv from 'dotenv';
import chalk from 'chalk';

// Load environment variables from .env
dotenv.config();

const API_KEY = process.env.TMDB_API_KEY as string;

if (!API_KEY) {
    console.error(chalk.red("Error: TMDB_API_KEY is not defined in the environment. Please add it to your .env file or export it."));
    process.exit(1);
}

// Configurable preferred providers
const PREFERRED_PROVIDERS = [
    'Netflix',
    'Amazon Prime Video',
    'Apple TV Plus',
    'Canal+',
    'Disney Plus',
    'Bbox VOD'
];

async function main() {
    // Basic argument parsing
    const urlArgIndex = process.argv.findIndex(arg => arg.startsWith('--url'));
    let watchlistUrl = 'https://www.imdb.com/user/ur19120979/watchlist/?ref_=ext_shr_lnk'; // default to user's URL
    
    if (urlArgIndex !== -1 && process.argv.length > urlArgIndex + 1) {
        watchlistUrl = process.argv[urlArgIndex + 1];
    } else if (process.argv[2] && !process.argv[2].startsWith('--')) {
        watchlistUrl = process.argv[2];
    }
    
    console.log(chalk.blue(`Fetching watchlist from: ${watchlistUrl} ...`));
    
    let titles: string[] = [];
    try {
        titles = await getWatchlistTitles(watchlistUrl);
        console.log(chalk.green(`\nFound ${titles.length} movies in your IMDb watchlist.\n`));
    } catch (e) {
        console.error(chalk.red("\nFailed to fetch the watchlist. Please ensure the list is Public.\n"));
        process.exit(1);
    }
    
    const client = new TmdbClient(API_KEY);
    
    console.log(chalk.blue("Checking streaming availability in France (FR)...\n"));
    
    // Check streaming status concurrently or sequentially (sequentially is safer and easier to display)
    // To speed up somewhat, we could batch but let's just do it sequentially for cleaner output and rate limits.
    
    const availableMovies: any[] = [];
    const unavailableMovies: string[] = [];
    const notFoundMovies: string[] = [];
    
    for (const title of titles) {
        process.stdout.write(`Analyzing "${title}"... `);
        
        try {
            const info = await client.checkMovieStreaming(title, 'FR');
            
            if (!info.found) {
                console.log(chalk.yellow("Not found on TMDB"));
                notFoundMovies.push(title);
                continue;
            }
            
            // Filter by preferred providers
            const validProviders = info.providers.filter(p => 
                PREFERRED_PROVIDERS.includes(p.provider_name) || 
                p.provider_name.toLowerCase().includes('canal') ||
                p.provider_name.toLowerCase().includes('apple')
            );
            
            if (validProviders.length > 0) {
                const names = validProviders.map(p => p.provider_name).join(', ');
                console.log(chalk.green(`OK - Streaming on: ${names}`));
                availableMovies.push({ title, providers: names });
            } else if (info.providers.length > 0) {
                // Available somewhere else
                const allNames = info.providers.map(p => p.provider_name).join(', ');
                console.log(chalk.gray(`Found on other services: ${allNames}`));
                unavailableMovies.push(title);
            } else {
                console.log(chalk.gray("No streaming providers found"));
                unavailableMovies.push(title);
            }
        } catch (e) {
            console.log(chalk.red("Error checking ID"));
        }
        
        // Slight delay to avoid hammering the API
        await new Promise(res => setTimeout(res, 100));
    }
    
    // Print Summary
    console.log(chalk.magenta("\n================ SUMMARY ================"));
    console.log(chalk.green(`🎉 ${availableMovies.length} movies available on your preferred services:`));
    availableMovies.forEach(m => {
        console.log(chalk.green(`  - ${m.title} `) + chalk.cyan(`(${m.providers})`));
    });
    
    console.log(chalk.gray(`\n💡 ${unavailableMovies.length} movies not available or on other services.`));
    console.log(chalk.yellow(`\n⚠️ ${notFoundMovies.length} movies could not be correctly identified on TMDB.`));
    console.log(chalk.magenta("=========================================\n"));
}

main().catch(e => console.error(e));
