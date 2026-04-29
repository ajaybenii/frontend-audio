// import { message } from "antd";

// apiErrorHandler.js
export const handleApiError = (error) => {
    let errorMessage = '';
    if (error && error.statusCode) {
        switch (error.statusCode) {
            case 400:
                errorMessage = error?.message;
                break;
            case 401:
                errorMessage = 'Unauthorized. Please login again.';
                break;
            case 403:
                if (error && error.data && error.data.name) {
                    errorMessage = `You lack the required permissions to ${error.data.name}. Please contact Administrator.`;
                } else {
                    errorMessage = error.message || 'You lack the required permissions to perform this action. Please contact Administrator.';
                }
                break;
            case 404:
                errorMessage = error?.message;
                break;
            case 502:
                errorMessage = error?.message;
                break;
            default:
                errorMessage = "An error occurred.";
                break;
        }
    }
    if (errorMessage) {
        message.error(errorMessage);
    }
};
