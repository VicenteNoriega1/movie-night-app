import { useParams } from "react-router-dom";
import { Button } from "@openai/apps-sdk-ui/components/Button";
import { Star } from "@openai/apps-sdk-ui/components/Icon";
import {
    Carousel,
    CarouselContent,
    CarouselItem,
    CarouselPrevious,
    CarouselNext,
} from "../../oai-ui-addons/carousel";
import { ScreenRouter, Route, useScreenNavigate } from "../../screen-router";

type MovieRecommendation = {
    title: string;
    releaseYear: number | null;
    posterUrl: string;
    genres: string[];
    briefDescription: string;
    whyRecommended: string;
    tmdbScore: number;
};

type Props = {
    basedOn: string;
    recommendations: MovieRecommendation[];
};

function MovieCard({
    movie,
    onClick,
}: {
    movie: MovieRecommendation;
    onClick: () => void;
}) {
    return (
        <button
            onClick={onClick}
            className="flex flex-col h-full bg-white rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition-shadow text-left overflow-hidden"
        >
            <div className="relative">
                <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    className="w-full aspect-[2/3] object-cover"
                />
                <div className="absolute top-2 right-2 bg-black/70 text-white px-2 py-1 rounded text-xs font-medium flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    {movie.tmdbScore}
                </div>
            </div>
            <div className="p-3 flex-1 flex flex-col">
                <h3 className="font-semibold text-gray-900 text-sm line-clamp-2 mb-1">
                    {movie.title}
                </h3>
                {movie.releaseYear && (
                    <p className="text-xs text-gray-500 mb-2">{movie.releaseYear}</p>
                )}
                {movie.genres.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-2">
                        {movie.genres.slice(0, 3).map((genre) => (
                            <span
                                key={genre}
                                className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded"
                            >
                                {genre}
                            </span>
                        ))}
                    </div>
                )}
                <p className="text-xs text-gray-600 line-clamp-2 flex-1">
                    {movie.briefDescription}
                </p>
                <div className="mt-2 pt-2 border-t border-gray-100">
                    <p className="text-xs text-blue-600 italic">{movie.whyRecommended}</p>
                </div>
            </div>
        </button>
    );
}

function CarouselView({ basedOn, recommendations }: Props) {
    const { navigate } = useScreenNavigate();

    const handleSeeReview = async (movie: MovieRecommendation) => {
        await window.openai.sendFollowUpMessage({
            prompt: `Give me a review of ${movie.title}${movie.releaseYear ? ` from ${movie.releaseYear}` : ""}`,
        });
    };

    return (
        <div className="max-w-4xl mx-auto p-4">
            <div className="mb-4">
                <h2 className="text-lg font-bold text-gray-900 mb-1">
                    Movie Recommendations
                </h2>
                <p className="text-sm text-gray-600">{basedOn}</p>
            </div>

            <Carousel opts={{ align: "start", loop: false }}>
                <CarouselContent className="gap-3">
                    {recommendations.map((movie, index) => (
                        <CarouselItem key={index} className="basis-2/3 md:basis-1/3">
                            <div className="h-full flex flex-col">
                                <div className="flex-1" onClick={() => navigate(`/detail/${index}`)}>
                                    <MovieCard movie={movie} onClick={() => { }} />
                                </div>
                                <div className="mt-2">
                                    <Button
                                        onClick={() => handleSeeReview(movie)}
                                        variant="outline"
                                        color="secondary"
                                        size="sm"
                                        block
                                    >
                                        See Review
                                    </Button>
                                </div>
                            </div>
                        </CarouselItem>
                    ))}
                </CarouselContent>
                <CarouselPrevious />
                <CarouselNext />
            </Carousel>
        </div>
    );
}

function DetailView({ recommendations }: Props) {
    const { movieIndex } = useParams();
    const { back } = useScreenNavigate();
    const index = parseInt(movieIndex || "0");
    const movie = recommendations[index];

    if (!movie) {
        return (
            <div className="p-4">
                <p className="text-gray-600">Movie not found</p>
            </div>
        );
    }

    const handleSeeReview = async () => {
        await window.openai.sendFollowUpMessage({
            prompt: `Give me a review of ${movie.title}${movie.releaseYear ? ` from ${movie.releaseYear}` : ""}`,
        });
    };

    return (
        <div className="min-h-screen bg-gray-50">
            <div className="max-w-4xl mx-auto p-6">
                <button
                    onClick={back}
                    className="text-sm text-gray-600 hover:text-gray-900 mb-4"
                >
                    ← Back to recommendations
                </button>

                <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex flex-col md:flex-row gap-6">
                        {/* Poster */}
                        <div className="flex-shrink-0 md:w-64">
                            <img
                                src={movie.posterUrl}
                                alt={movie.title}
                                className="w-full rounded-lg shadow-md"
                            />
                            <div className="mt-3 flex items-center justify-center gap-2 bg-gray-100 rounded-lg py-2">
                                <Star className="w-5 h-5 text-yellow-500" />
                                <span className="font-semibold text-gray-900">
                                    {movie.tmdbScore}/10
                                </span>
                                <span className="text-sm text-gray-600">TMDB Score</span>
                            </div>
                        </div>

                        {/* Details */}
                        <div className="flex-1">
                            <h1 className="text-3xl font-bold text-gray-900 mb-2">
                                {movie.title}
                            </h1>

                            {movie.releaseYear && (
                                <p className="text-lg text-gray-600 mb-4">{movie.releaseYear}</p>
                            )}

                            {movie.genres.length > 0 && (
                                <div className="flex flex-wrap gap-2 mb-4">
                                    {movie.genres.map((genre) => (
                                        <span
                                            key={genre}
                                            className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm"
                                        >
                                            {genre}
                                        </span>
                                    ))}
                                </div>
                            )}

                            <div className="mb-6">
                                <h3 className="font-semibold text-gray-900 mb-2 text-lg">
                                    Why We Recommend This
                                </h3>
                                <p className="text-blue-600 italic mb-4">{movie.whyRecommended}</p>
                            </div>

                            <div className="mb-6">
                                <h3 className="font-semibold text-gray-900 mb-2 text-lg">
                                    Overview
                                </h3>
                                <p className="text-gray-700 leading-relaxed">
                                    {movie.briefDescription}
                                </p>
                            </div>

                            <Button
                                onClick={handleSeeReview}
                                variant="solid"
                                color="primary"
                                size="lg"
                            >
                                See Full Review
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function Component(props: Props) {
    // Defensive: Handle missing or invalid props
    if (!props || !props.recommendations || props.recommendations.length === 0) {
        return (
            <div className="p-4 max-w-4xl mx-auto">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-red-800 font-medium">Unable to load recommendations</p>
                    <p className="text-red-600 text-sm mt-1">
                        {props?.basedOn === "Error"
                            ? (props.recommendations?.[0]?.briefDescription || "Please try again later.")
                            : "No recommendations available. Please try again."}
                    </p>
                </div>
            </div>
        );
    }

    return (
        <ScreenRouter>
            <Route path="/" element={<CarouselView {...props} />} inline />
            <Route
                path="/detail/:movieIndex"
                element={<DetailView {...props} />}
                fullscreen
            />
        </ScreenRouter>
    );
}
