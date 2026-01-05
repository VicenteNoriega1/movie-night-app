import { TMDBClient } from "../../integrations/tmdb";

type Env = {
    TMDB_API_KEY: string;
};

type ToolContext = {
    env: Env;
    input: {
        mood?: string;
        genre?: string;
        similarTo?: string;
        forAudience?: string;
    };
};

// Map genre names to TMDB genre IDs
const GENRE_MAP: Record<string, number> = {
    action: 28,
    adventure: 12,
    animation: 16,
    comedy: 35,
    crime: 80,
    documentary: 99,
    drama: 18,
    family: 10751,
    fantasy: 14,
    history: 36,
    horror: 27,
    music: 10402,
    mystery: 9648,
    romance: 10749,
    "science fiction": 878,
    "sci-fi": 878,
    scifi: 878,
    "tv movie": 10770,
    thriller: 53,
    war: 10752,
    western: 37,
};

// Map moods to genre IDs
const MOOD_TO_GENRE: Record<string, number[]> = {
    funny: [35], // Comedy
    scary: [27], // Horror
    heartwarming: [10749, 10751], // Romance, Family
    intense: [53, 28], // Thriller, Action
    relaxing: [10749, 35], // Romance, Comedy
    exciting: [28, 12], // Action, Adventure
    thoughtful: [18, 36], // Drama, History
    inspiring: [18, 36], // Drama, History
    suspenseful: [53, 80], // Thriller, Crime
};

// Map audience to appropriate filters
function getAudienceFilters(
    audience: string
): { genreIds?: number[]; minRating?: number } {
    const lower = audience.toLowerCase();
    if (lower.includes("kid") || lower.includes("child")) {
        return { genreIds: [16, 10751] }; // Animation, Family
    }
    if (lower.includes("family")) {
        return { genreIds: [10751, 12, 16] }; // Family, Adventure, Animation
    }
    if (lower.includes("date")) {
        return { genreIds: [10749, 35] }; // Romance, Comedy
    }
    return {};
}

// Create error state structured content
function createErrorState(errorMessage: string) {
    return {
        basedOn: "Error",
        recommendations: [
            {
                title: "Unable to load recommendations",
                releaseYear: null,
                posterUrl: "https://placehold.co/342x513?text=Error",
                genres: [],
                briefDescription: errorMessage,
                whyRecommended: "Please try again later or try a different search.",
                tmdbScore: 0,
            },
        ],
    };
}

export default async function handler(ctx: ToolContext) {
    try {
        const { mood, genre, similarTo, forAudience } = ctx.input;

        // Check API key
        if (!ctx.env.TMDB_API_KEY) {
            const errorMsg = "TMDB API key is not configured. Please contact support.";
            return {
                content: [{ type: "text" as const, text: errorMsg }],
                structuredContent: createErrorState(errorMsg),
            };
        }

        const client = new TMDBClient(ctx.env.TMDB_API_KEY);

        let movies;
        let basedOn = "";

        // If similarTo is provided, find that movie first and get recommendations
        if (similarTo) {
            try {
                const searchResults = await client.searchMovie(similarTo);

                if (!searchResults.results || searchResults.results.length === 0) {
                    const errorMsg = `Could not find a movie titled "${similarTo}". Please check the spelling or try a different title.`;
                    return {
                        content: [{ type: "text" as const, text: errorMsg }],
                        structuredContent: createErrorState(errorMsg),
                    };
                }

                const movie = searchResults.results[0];
                const recommendations = await client.getMovieRecommendations(movie.id);

                // If not enough recommendations, try similar movies
                if (recommendations.results.length < 3) {
                    const similar = await client.getSimilarMovies(movie.id);
                    movies = [...recommendations.results, ...similar.results];
                } else {
                    movies = recommendations.results;
                }

                basedOn = `Movies similar to "${movie.title}"`;
            } catch (error) {
                const errorMsg = error instanceof Error && error.message.includes("401")
                    ? "Movie database connection issue. Please try again later."
                    : "Unable to find similar movies at this time. Please try again.";

                return {
                    content: [{ type: "text" as const, text: errorMsg }],
                    structuredContent: createErrorState(errorMsg),
                };
            }
        }
        // Otherwise use discover with filters
        else {
            const params: Record<string, string> = {
                sort_by: "popularity.desc",
                "vote_count.gte": "100", // Ensure movies have enough votes
            };

            // Collect all genre IDs to merge filters
            const genreIds: number[] = [];

            // Apply genre filter
            if (genre) {
                const genreId = GENRE_MAP[genre.toLowerCase()];
                if (genreId) {
                    genreIds.push(genreId);
                    basedOn = `${genre.charAt(0).toUpperCase() + genre.slice(1)} movies`;
                }
            }

            // Apply mood filter (merge with genre)
            if (mood) {
                const moodGenres = MOOD_TO_GENRE[mood.toLowerCase()];
                if (moodGenres) {
                    genreIds.push(...moodGenres);
                    if (basedOn) {
                        basedOn = `${mood.charAt(0).toUpperCase() + mood.slice(1)} ${basedOn.toLowerCase()}`;
                    } else {
                        basedOn = `${mood.charAt(0).toUpperCase() + mood.slice(1)} movies`;
                    }
                }
            }

            // Apply audience filter (merge with others)
            if (forAudience) {
                const audienceFilters = getAudienceFilters(forAudience);
                if (audienceFilters.genreIds) {
                    genreIds.push(...audienceFilters.genreIds);
                    if (basedOn) {
                        basedOn = `${basedOn} for ${forAudience}`;
                    } else {
                        basedOn = `Movies for ${forAudience}`;
                    }
                }
            }

            // Merge all genre IDs (remove duplicates)
            if (genreIds.length > 0) {
                const uniqueGenres = [...new Set(genreIds)];
                params.with_genres = uniqueGenres.join(",");
            }

            // Default if no filters
            if (!basedOn) {
                basedOn = "Popular movies you might enjoy";
                params.sort_by = "vote_average.desc";
                params["vote_count.gte"] = "1000";
            }

            try {
                const discoverResults = await client.discoverMovies(params);
                movies = discoverResults.results || [];
            } catch (error) {
                const errorMsg = error instanceof Error && error.message.includes("401")
                    ? "Movie database connection issue. Please try again later."
                    : "Unable to discover movies at this time. Please try again.";

                return {
                    content: [{ type: "text" as const, text: errorMsg }],
                    structuredContent: createErrorState(errorMsg),
                };
            }
        }

        // Validate we have movies
        if (!movies || movies.length === 0) {
            const errorMsg = "No movies found matching your criteria. Please try different filters.";
            return {
                content: [{ type: "text" as const, text: errorMsg }],
                structuredContent: createErrorState(errorMsg),
            };
        }

        // Take only top 3 recommendations
        const topMovies = movies.slice(0, 3);

        // Enhance each movie with genre names
        let genreMap: Map<number, string>;
        try {
            const genresResponse = await client.getGenres();
            genreMap = new Map(genresResponse.genres.map((g) => [g.id, g.name]));
        } catch (error) {
            // If genre fetch fails, continue with empty genre names
            genreMap = new Map();
        }

        const recommendations = topMovies.map((movie) => ({
            title: movie.title || "Unknown Title",
            releaseYear: movie.release_date
                ? new Date(movie.release_date).getFullYear()
                : null,
            posterUrl: client.getPosterUrl(movie.poster_path, "w342"),
            genres: (movie.genre_ids || []).map((id) => genreMap.get(id) || "").filter(Boolean),
            briefDescription: movie.overview && movie.overview.length > 150
                ? movie.overview.substring(0, 150) + "..."
                : movie.overview || "No description available.",
            whyRecommended: generateRecommendation(movie, mood, genre, forAudience),
            tmdbScore: Math.round((movie.vote_average || 0) * 10) / 10,
        }));

        return {
            content: [
                {
                    type: "text" as const,
                    text: `${basedOn}. Here are ${recommendations.length} recommendations.`,
                },
            ],
            structuredContent: {
                basedOn,
                recommendations,
            },
        };
    } catch (error) {
        // Catch-all error handler
        const errorMsg = error instanceof Error
            ? error.message
            : "An unexpected error occurred while finding recommendations.";

        return {
            content: [{ type: "text" as const, text: errorMsg }],
            structuredContent: createErrorState(errorMsg),
        };
    }
}

function generateRecommendation(
    movie: any,
    mood?: string,
    genre?: string,
    forAudience?: string
): string {
    const score = movie.vote_average || 0;

    if (score >= 8) {
        return "Highly rated and widely acclaimed by viewers.";
    } else if (score >= 7) {
        return "Well-received by audiences with strong reviews.";
    } else if (score >= 6) {
        return "A solid choice with positive viewer feedback.";
    } else {
        return "An interesting option worth considering.";
    }
}
