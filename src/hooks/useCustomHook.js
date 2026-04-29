import { useState, useEffect, useRef } from 'react';
import { CognitoUser, CognitoUserPool, CognitoRefreshToken } from 'amazon-cognito-identity-js';
import Pool from '../components/UserPool/UserPool';
import axios from 'axios';
import apiConfig from '../config/baseUrls';
import { auth, onAuthStateChanged } from '../firbase.js';

const checkExpirationTime = (tokenTime) => {
    const dt1 = new Date(tokenTime);
    const dt2 = new Date();
    const diff = (dt2.getTime() - dt1.getTime()) / 1000;
    const diffHours = diff / (60 * 60);
    return Math.abs(Math.round(diffHours));
};
const refreshCognitoIdToken = async (refreshToken, username) => {
    return new Promise((resolve, reject) => {
        const poolData = {
            UserPoolId: Pool.userPoolId,
            ClientId: Pool.clientId
        };
        const userPool = new CognitoUserPool(poolData);
        const userData = {
            Username: username,
            Pool: userPool
        };
        const cognitoUser = new CognitoUser(userData);
        const refreshCognitoToken = new CognitoRefreshToken({ RefreshToken: refreshToken });
        cognitoUser.refreshSession(refreshCognitoToken, (err, session) => {
            if (err) {
                console.error('Cognito token refresh error:', err);
                reject(err);
                return;
            }
            const newIdToken = session.getIdToken().getJwtToken();
            const newAccessToken = session.accessToken.getJwtToken();
            localStorage.setItem('idToken', newIdToken);
            localStorage.setItem('accessToken', newAccessToken);
            const date = new Date();
            localStorage.setItem('tokenTime', date.toString());
            resolve(newIdToken);
        });
    });
};

const waitForAuthState = () => {
    return new Promise((resolve) => {
        // If auth state is already available, return immediately
        if (auth.currentUser) {
            resolve(auth.currentUser);
            return;
        }
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            unsubscribe(); // Unsubscribe after first state change
            resolve(user);
        });
        setTimeout(() => {
            unsubscribe();
            resolve(auth.currentUser || null);
        }, 5000);
    });
};

const refreshFirebaseIdToken = async () => {
    try {
        const currentUser = await waitForAuthState();

        if (!currentUser) {
            const userEmail = localStorage.getItem('userEmail');
            const authProvider = localStorage.getItem('authProvider');
            if (authProvider === 'firebase' && userEmail) {
                throw new Error('Firebase user session expired. Please sign in again.');
            } else if (!userEmail) {
                throw new Error('No Firebase user found. Please sign in again.');
            } else {
                throw new Error('Firebase authentication not available. Please sign in again.');
            }
        }

        const storedEmail = localStorage.getItem('userEmail');
        if (storedEmail && currentUser.email && currentUser.email.toLowerCase() !== storedEmail.toLowerCase()) {
            console.warn('Firebase user email mismatch. Stored:', storedEmail, 'Current:', currentUser.email);
        }
        const newIdToken = await currentUser.getIdToken(true);

        if (!newIdToken) {
            throw new Error('Failed to get Firebase ID token');
        }

        localStorage.setItem('idToken', newIdToken);
        sessionStorage.setItem('idToken', newIdToken);
        const date = new Date();
        localStorage.setItem('tokenTime', date.toString());
        localStorage.setItem('UserAuth', 'authorized');
        sessionStorage.setItem('UserAuth', 'authorized');

        return newIdToken;
    } catch (error) {
        console.error('Firebase token refresh error:', error);
        if (error.code === 'auth/user-token-expired' ||
            error.code === 'auth/user-disabled' ||
            error.message.includes('session expired') ||
            error.message.includes('not authenticated')) {
            // Clear Firebase-related auth data
            localStorage.removeItem('idToken');
            localStorage.removeItem('UserAuth');
            sessionStorage.removeItem('idToken');
            sessionStorage.removeItem('UserAuth');
            console.warn('Cleared auth data due to token refresh failure');
        }

        throw error;
    }
};

const checkAndRefreshToken = async (refreshToken, tokenTime, username) => {
    const authProvider = localStorage.getItem('authProvider') || 'cognito';
    const timeDifference = checkExpirationTime(tokenTime);
    if (timeDifference !== 0) {
        try {
            if (authProvider === 'firebase') {
                const refreshedIdToken = await refreshFirebaseIdToken();
                return refreshedIdToken;
            } else {
                // Default to Cognito
                const refreshedIdToken = await refreshCognitoIdToken(refreshToken, username);
                return refreshedIdToken;
            }
        } catch (error) {
            console.error('Token refresh failed:', error);
            return null;
        }
    }
    return null;
};

export const useAxiosAPIcall = () => {
    const [data, setData] = useState(null);
    const [error, setError] = useState(null);
    const [idToken] = useState(localStorage.getItem('idToken'));
    const [tokenTime] = useState(localStorage.getItem('tokenTime'));
    const [username] = useState(localStorage.getItem('userEmail'));
    const [refreshToken] = useState(localStorage.getItem('refreshToken'));
    const apiCallRequest = async (requestData, onSuccess, onFailure) => {
        const refreshedIdToken = await checkAndRefreshToken(refreshToken, tokenTime, username);
        const config = {
            method: requestData.method,
            maxBodyLength: Infinity,
            url: requestData.url,
            headers: {
                'Authorization': refreshedIdToken || idToken,
                'Content-Type': 'application/json'
            },
            data: requestData.payloadData
        };
        if (idToken) {
            await axios(config)
                .then((response) => {
                    setData(response);
                    onSuccess(response);
                })
                .catch((error) => {
                    setError(error);
                    onFailure(error.response?.data);
                });
        }
    };
    const fetchPermissions = async (type, action, onSuccess, onFailure) => {
        const refreshedIdToken = await checkAndRefreshToken(refreshToken, tokenTime, username);
        const config = {
            method: 'get',
            maxBodyLength: Infinity,
            url: `${apiConfig.base_url}/read/permission_exists?type=${type}&action=${action}`,
            headers: {
                'Authorization': refreshedIdToken || idToken,
                'Content-Type': 'application/json'
            },
            data: ''
        };
        if (idToken) {
            await axios(config)
                .then((response) => {
                    onSuccess(response);
                })
                .catch((error) => {
                    onFailure(error.message);
                });
        }
    };
    const apiCallRequestWithoutToken = async (requestData, onSuccess, onFailure) => {
        const has2mgsFlag = localStorage.getItem('has2mgsFlag');
        const headers = {
            'Content-Type': 'application/json'
        };

        if (has2mgsFlag === 'true') {
            headers['auth_provider'] = 'gcp';
            headers['region'] = 'me-central2';
        }

        const config = {
            method: requestData.method,
            maxBodyLength: Infinity,
            url: requestData.url,
            headers: headers,
            data: requestData.payloadData
        };

        await axios(config)
            .then((response) => {
                setData(response);
                onSuccess(response);
            })
            .catch((error) => {
                setError(error);
                onFailure(error.response?.data);
            });
    };
    return { data, error, apiCallRequest, fetchPermissions, apiCallRequestWithoutToken };
};

// Fires `onExit` when the page is being backgrounded/closed.
// - `visibilitychange` (hidden) covers switching tabs / app background.
// - `pagehide` covers bfcache/navigation.
// - `beforeunload` covers refresh/close (optionally shows a browser prompt).
export const usePageExit = ({
    enabled = true,
    onExit,
    promptOnBeforeUnload = false,
} = {}) => {
    const onExitRef = useRef(onExit);
    useEffect(() => {
        onExitRef.current = onExit;
    }, [onExit]);

    useEffect(() => {
        if (!enabled) return;
        const fire = () => {
            try {
                onExitRef.current && onExitRef.current();
            } catch (_) {
                // ignore
            }
        };

        const handleBeforeUnload = (event) => {
            fire();
            if (promptOnBeforeUnload) {
                event.preventDefault();
                event.returnValue = '';
            }
        };

        const handlePageHide = () => {
            fire();
        };

        const handleVisibilityChange = () => {
            if (document.visibilityState !== 'hidden') return;
            fire();
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        window.addEventListener('pagehide', handlePageHide);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            window.removeEventListener('pagehide', handlePageHide);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [enabled, promptOnBeforeUnload]);
};
export const validateCommaSeperatedEmails = (email, setValidationErrors, setIsValid) => {
    const emails = email.split(',').map((e) => e.trim()).filter((e) => e);
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const invalidCount = emails.filter((e) => !emailRegex.test(e)).length;

    // Only show a single generic error message when any invalid emails exist
    const errors = invalidCount > 0 ? ['Invalid email format'] : [];

    setValidationErrors(errors);
    setIsValid(invalidCount === 0);
    if (invalidCount > 0) {
        // Auto-hide the error message after 5 seconds
        setTimeout(() => {
            try {
                setValidationErrors([]);
                setIsValid(true);
            } catch (_) {
                // ignore if component unmounted
            }
        }, 5000);
    }
    return invalidCount === 0;
};
export const BandwidthDetector = () => {
    const [speedInfo, setSpeedInfo] = useState(null);
    useEffect(() => {
        if (navigator.connection) {
            const connection = navigator.connection;
            if ('downlink' in connection && 'effectiveType' in connection) {
                setSpeedInfo({
                    downloadSpeed: connection.downlink,
                    connectionType: connection.effectiveType,
                });
            } else {
                setSpeedInfo({ message: 'Internet speed information not available.' });
            }
        } else {
            setSpeedInfo({ message: 'Internet speed detection not supported in this browser.' });
        }
    }, []);
    return speedInfo;
};

export const numericDateFormat = () => {
    const date = new Date();
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}${month}${day}${hours}${minutes}${seconds}`;
}

export const numericToStringDateFormate = (input) => {
    const inputString = String(input);
    const year = inputString.substring(0, 4);
    const month = inputString.substring(4, 6);
    const day = inputString.substring(6, 8);
    const hour = inputString.substring(8, 10);
    const minute = inputString.substring(10, 12);
    const second = inputString.substring(12, 14);

    // Create a new Date object without using Date.UTC
    const date = new Date(year, month - 1, day, hour, minute, second);

    // Define options for formatting the date and time separately
    const dateOptions = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    };

    const timeOptions = {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
    };

    // Format the date and time separately using the default timezone
    const formattedDate = new Intl.DateTimeFormat('en-US', dateOptions).format(date);
    const formattedTime = new Intl.DateTimeFormat('en-US', timeOptions).format(date);

    return `${formattedDate}, ${formattedTime}`;
};

export function formatDateToUserTimezone(dateString) {
    const date = new Date(dateString);
    const options = {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    };

    const formatter = new Intl.DateTimeFormat(navigator.language, options);
    const formattedDate = formatter.format(date);
    const [formattedDatePart, formattedTimePart] = formattedDate.split(', ');
    return `${formattedDatePart}, ${formattedTimePart}`;
}

export const correctNameofSteps = (input) => {
    const stepNameMap = {
        'technical_skill_question': 'Technical Skill',
        'aptitude_skill_question': 'Aptitude',
        'behavioral_questions': 'Behavioral Skill',
        'communication_questions': 'Communication Skill',
        'custom_questions': 'Communication Skill',
        'written_skills': 'Writting Skills',
        'additional_instruction': 'Additional Instruction',
        'typing_skills_score': 'Typing Skills'
    };
    return stepNameMap[input] || 'N/A';
};

export function getAssessmentSetupHeading(assessmentType) {
    const t = assessmentType || '';
    if (t === 'talentinsights_assessment') return 'Talent Selection Assessment Setup';
    if (t === 'leadership_assessment') return 'Talent Development Assessment Setup';
    if (t === 'ai_interview') return 'AI Interview Setup';
    if (t === 'cv_matching') return 'CV Matching Setup';
    if (t === 'coding_evaluation') return 'Coding Evaluation Setup';
    return 'Assessment Setup';
}
