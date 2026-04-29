window.addEventListener('message', handleProctorMessage, false);

var epServerUrl = 'https://exam.hostexam.net/';

var Events = Object.freeze({
    START: 'START',
    STOP: 'STOP',
    CHAT: 'CHAT',
    BROADCAST: 'BROADCAST',
    SYSTEM_CHECK_SUCCESS: 'SYSTEM_CHECK_SUCCESS',
    SYSTEM_CHECK_FAILED: 'SYSTEM_CHECK_FAILED',
    CAMERA_UNAVAILABLE: 'CAMERA_UNAVAILABLE',
    SCREEN_UNAVAILABLE: 'SCREEN_UNAVAILABLE',
    MICROPHONE_UNAVAILABLE: 'MICROPHONE_UNAVAILABLE',
    INTERNET_CONNECTED: 'INTERNET_CONNECTED',
    INTERNET_DISCONNECTED: 'INTERNET_DISCONNECTED',
    PROCTORING_STOPPED: 'PROCTORING_STOPPED',
    SESSION_EXPIRED: 'SESSION_EXPIRED',
    PAUSE_TEST: 'PAUSE_TEST',
    PAUSE_CONFIRM: 'PAUSE_CONFIRM',
    RESUME_TEST: 'RESUME_TEST',
    RESUME_CONFIRM: 'RESUME_CONFIRM',
    END_TEST: 'END_TEST',
    END_CONFIRM: 'END_CONFIRM',
    AI_ALERTS: 'AI_ALERTS',
    CLOSED_PROCTORING_WINDOW: 'PROCTORING_WINDOW_CLOSED',
});

var TestState = Object.freeze({
    NOT_STARTED: 'NOT_STARTED',
    STARTED: 'STARTED',
    PAUSED: 'PAUSED',
    ENDED: 'ENDED',
});

var TYPE_KEY = 'type',
    DATA_KEY = 'data',
    TIME_KEY = 'time',
    METADATA_KEY = 'metadata';

var launchSuccessCallback, launchErrorCallback;
var isProctoringStoppedSent = false;
var proctoringStarted = false;
var internetStatus = Events.INTERNET_CONNECTED;
var _testState = TestState.NOT_STARTED;

function handleProctorMessage(event) {
    if (!event || !event.data) {
        return;
    }
    var data = event.data;

    switch (data.type) {
        case Events.SYSTEM_CHECK_SUCCESS:
            launchSuccessCallback(proctoringSession);
            isProctoringStoppedSent = false;
            break;
        case Events.SYSTEM_CHECK_FAILED:
            launchErrorCallback(data);
            break;
        case Events.INTERNET_CONNECTED:
        case Events.INTERNET_DISCONNECTED:
            internetStatus =
                data.type === Events.INTERNET_CONNECTED
                    ? Events.INTERNET_CONNECTED
                    : Events.INTERNET_DISCONNECTED;
            if (typeof proctoringSession.getEventListener() == 'function') {
                proctoringSession.getEventListener()(data);
            }
            break;
        case Events.CHAT:
            if (typeof proctoringSession.getMessageListener() == 'function') {
                proctoringSession.getMessageListener()(data);
            }
            break;
        case Events.BROADCAST:
            if (typeof proctoringSession.getBroadcastMessageListener() == 'function') {
                proctoringSession.getBroadcastMessageListener()(data);
            }
            break;
        case Events.CLOSED_PROCTORING_WINDOW:
        case Events.PAUSE_TEST:
        case Events.RESUME_TEST:
        case Events.END_TEST:
            if (typeof proctoringSession.getEventListener() == 'function') {
                proctoringSession.getEventListener()(data);
            }
            break;
        case Events.SESSION_EXPIRED:
        case Events.CAMERA_UNAVAILABLE:
        case Events.SCREEN_UNAVAILABLE:
        case Events.MICROPHONE_UNAVAILABLE:
            if (typeof proctoringSession.getErrorListener() == 'function') {
                proctoringSession.getErrorListener()(data);
            }
            break;
        case Events.AI_ALERTS:
            if (typeof proctoringSession.getAIAlertsListener() == 'function') {
                proctoringSession.getAIAlertsListener()(data);
            }
            break;
        case Events.PROCTORING_STOPPED:
            if (isProctoringStoppedSent) {
                return;
            }

            proctoringStarted = false;

            if (typeof proctoringSession.getErrorListener() == 'function') {
                proctoringSession.getErrorListener()(data);
            }
            isProctoringStoppedSent = true;
            break;
    }
}

var proctoringSession = new (function () {
    var eventListener, messageListener, errorListener, aialertListener, broadcastMessageListener;
    proctoringStarted = false;
    var candidateStoppedProctoring = false;

    function startProctoring() {
        if (proctoringStarted) return;
        var message = new Object();
        message[TYPE_KEY] = Events.START;
        message[METADATA_KEY] = {
            isTestPaused: _testState === TestState.PAUSED ? true : false,
        };
        EP.sendProctorMessage(message);
        proctoringStarted = true;
        candidateStoppedProctoring = false;
    }

    function stopProctoring() {
        if (candidateStoppedProctoring) return;
        var message = new Object();
        message[TYPE_KEY] = Events.STOP;
        EP.sendProctorMessage(message);
        candidateStoppedProctoring = true;
        proctoringStarted = false;
    }

    // meta - Sent by LMS and it must be same meta as sent to LMS on PAUSE_TEST by the Proctor
    function pauseConfirm(meta) {
        _testState = TestState.PAUSED;
        sendConfirmationToProctor(Events.PAUSE_CONFIRM, meta);
    }

    // meta - Sent by LMS and it must be same meta as sent to LMS on RESUME_TEST by the Proctor
    function resumeConfirm(meta) {
        _testState = TestState.STARTED;
        sendConfirmationToProctor(Events.RESUME_CONFIRM, meta);
    }

    // meta - Sent by LMS and it must be same meta as sent to LMS on End_TEST by the Proctor
    function endConfirm(meta) {
        sendConfirmationToProctor(Events.END_CONFIRM, meta);

        candidateStoppedProctoring = true;
        proctoringStarted = false;
    }

    function sendConfirmationToProctor(messageType, meta) {
        var message = new Object();
        message[TYPE_KEY] = messageType;
        message[TIME_KEY] = Date.now();

        if (!meta) {
            message[METADATA_KEY] = { from: '' };
        } else {
            message[METADATA_KEY] = meta.metadata;
        }
        EP.sendProctorMessage(message);
    }

    function setEventListener(eventL) {
        eventListener = eventL;
    }

    function getEventListener() {
        return eventListener;
    }

    function setMessageListener(messageL) {
        messageListener = messageL;
    }

    function getMessageListener() {
        return messageListener;
    }

    function setErrorListener(errorL) {
        errorListener = errorL;
    }

    function getErrorListener() {
        return errorListener;
    }

    function setAIAlertsListener(aiL) {
        aialertListener = aiL;
    }

    function getAIAlertsListener() {
        return aialertListener;
    }

    function sendMessage(chat) {
        var message = {};
        message[TYPE_KEY] = Events.CHAT;
        message[DATA_KEY] = chat;
        EP.sendProctorMessage(message);
    }

    function getBroadcastMessageListener() {
        return broadcastMessageListener;
    }

    function setBroadcastMessageListener(messageL) {
        broadcastMessageListener = messageL;
    }

    return {
        start: startProctoring,
        stop: stopProctoring,
        setEventListener: setEventListener,
        getEventListener: getEventListener,
        setMessageListener: setMessageListener,
        getMessageListener: getMessageListener,
        setBroadcastMessageListener: setBroadcastMessageListener,
        getBroadcastMessageListener: getBroadcastMessageListener,
        setErrorListener: setErrorListener,
        getErrorListener: getErrorListener,
        setAIAlertsListener: setAIAlertsListener,
        getAIAlertsListener: getAIAlertsListener,
        sendMessage: sendMessage,
        pauseConfirm: pauseConfirm,
        resumeConfirm: resumeConfirm,
        endConfirm: endConfirm,
    };
})();

export var EP = new (function () {
    var eoPaas;
    // function launch(token, successCallback, errorCallback) {
    function launch(examguid, successCallback, errorCallback, proctoringWindowLink = null) {
        // Temporary Fix for PAAS Demo
        // if (epServerUrl.indexOf('localhost') > 0) {
        //     epServerUrl = window.location.origin;
        // }

        if (proctoringWindowLink) {
            epServerUrl = proctoringWindowLink;
        }

        var params = {
            // token: token,
            examguid: examguid,
            target: window.location.origin,
        };

        const encryptedParams = btoa(JSON.stringify(params));
        var strWindowFeatures =
            'popup=yes,height=600,width=1000,scrollbars=yes,toolbar=0,location=0,statusbar=0,menubar=0';
        // epServerUrl = 'http://localhost:60528/account'; examapp base link for token-verification
        eoPaas = window.open(
            epServerUrl + '/account/token-verification/' + encryptedParams,
            '_blank',
            strWindowFeatures
        );

        launchSuccessCallback = successCallback;
        launchErrorCallback = errorCallback;
    }
    function sendProctorMessage(message) {
        eoPaas.postMessage(message, epServerUrl);
    }

    return {
        launch: launch,
        sendProctorMessage: sendProctorMessage,
    };
})();
