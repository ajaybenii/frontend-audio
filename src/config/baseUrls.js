const getEnvironment = () => {
    const { hostname } = window.location;
    if (hostname.includes('edmyst.coach') || hostname.includes('prod')) {
        return 'prod';
    } else if (hostname.includes('stage')
    ) {
        return 'stage';
    } else if (hostname.includes('dev')) {
        return 'dev';
    }
    return 'dev';
};

const getApiConfig = () => {
    const environment = getEnvironment();
    switch (environment) {
        case 'dev':
            return {
                base_url: "https://2gzxik6988.execute-api.us-east-1.amazonaws.com/Prod",
                base_url_candidate_pov: "https://n0bkblehkh.execute-api.us-east-1.amazonaws.com/Prod",
                technical_skills_recommendations: "https://f4uj3ktpmpikbak733jpfpmop40pltir.lambda-url.us-east-1.on.aws/recommendations"
            };
        case 'stage':
            return {
                base_url: "https://og2dm6zs5c.execute-api.us-east-1.amazonaws.com/Prod",
                base_url_candidate_pov: "https://8kur33l9qb.execute-api.us-east-1.amazonaws.com/Prod",
                technical_skills_recommendations: "https://o5i7urp4crdlwjjyhmvltceoey0xtnac.lambda-url.us-east-1.on.aws/recommendations"
            };
        default:
            return {
                base_url: "https://c8l6jwqmna.execute-api.us-east-1.amazonaws.com/Prod",
                base_url_candidate_pov: "https://hiei1xp8cb.execute-api.us-east-1.amazonaws.com/Prod",
                technical_skills_recommendations: "https://ihxztyucxfa3fu2tgndzzfonhu0daind.lambda-url.us-east-1.on.aws/recommendations"
            };
    }
};

const apiConfig = getApiConfig();
export default apiConfig;