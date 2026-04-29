import { createContext, useState, useEffect } from 'react'
import { useContext } from 'react';
//Creating global storage

const GlobalStorageContext = createContext();
//Creating provider which will take App.jsx as children

export const GlobalStorageProvider = ({ children }) => {
    const [dashboardRedirect, setDashboardRedirect] = useState();
    // Assessment Permission (P stand for permission)
    const [createUserP, setCreateUserP] = useState(false);
    const [createRoleP, setCreateRoleP] = useState(false);
    const [assignRoleP, setAssignRoleP] = useState(false);
    const [createAssessmentP, setCreateAssessmentP] = useState(false);
    const [reassignAssessmentP, setReassignAssessmentP] = useState(false);
    const [viewAssessmentP, setViewAssessmentP] = useState(false);
    const [sendMessagesP, setSendMessagesP] = useState(false);
    const [addCandidateP, setAddCandidateP] = useState(false);
    const [extendDateP, setExtendDateP] = useState(false);
    const [removePermissionP, setRemovePermissionP] = useState(false);
    const [removeUserP, setRemoveUserP] = useState(false);
    const [userPerformanceMenuP, setUserPerformanceMenuP] = useState(false);
    const [functionalTrainingMenuP, setFunctionalTrainingMenuP] = useState(false);
    const [developmentDashboardP, setDevelopmentDashboardP] = useState(false);
    //collapse
    const [collapse, setCollapse] = useState(true);
    //Timer
    const [seconds, setSeconds] = useState(0);
    const [minutes, setMinutes] = useState(0);
    //State to show timer
    const [showTimer, setShowTimer] = useState(false);
    const [startT, setStartT] = useState(false);
    const [stopT, setStopT] = useState();
    //State to track minutes
    const [trackMins, setTrackMins] = useState(0);
    //Assessment
    const [title, setTitle] = useState('');
    const [referenceNumber, setReferenceNumber] = useState('');
    const [selectedFile, setSelectedFile] = useState(null);
    const [organization, setOrganization] = useState('');
    const [programName, setProgramName] = useState('');
    const [date, setDate] = useState('');
    const [JD, setJD] = useState('');
    const [proctoring, setProctoring] = useState(false);
    const [interviewMode, setInterviewMode] = useState('video');
    const [organizationLogo, setOrganizationLogo] = useState(null);
    const [created, setCreated] = useState(false);
    const [negativeMarking, setNegativeMarking] = useState({
        negative_marking: false,
        positive_marks: 1,
        negative_marks: 0
    });
    const [selectedDeadline, setSelectedDeadline] = useState(null);
    const [customHour, setCustomHour] = useState('');
    const [showCustomInput, setShowCustomInput] = useState(false);
    //weightge
    const [scale1, setScale1] = useState("");
    const [scale2, setScale2] = useState("");
    const [scale3, setScale3] = useState("");
    const [scale4, setScale4] = useState("");
    const [scale5, setScale5] = useState("");
    const [scale6, setScale6] = useState("");
    const [scale7, setScale7] = useState("");
    const [reportingRequired, setReportingRequired] = useState();
    const [timerLevel, setTimerLevel] = useState();
    const [sectionTimer, setSectionTimer] = useState({ technical_skill_question: 30, aptitude_skill_question: 30, behavioral_questions: 30, communication_questions: 30, written_skills: 30, additional_question: 30 });
    // const [codingSimulationRequired, setCodingSimulation] = useState(false);
    const [checkedSkills, setCheckedSkills] = useState({
        behavioral_skill: true,
        communication_skill: true,
        technical_skill: true,
        writing_skill: true,
        aptitude_skill: true,
        compliance_skill: false
    });
    const [switchNavigate, setSwitchNavigate] = useState({
        "technical_skill": true,
        "aptitude_skill": true,
        "behavioral_skill": true,
        "communication_skill": true,
        "writing_skill": true,
        "relevant_experience": true,
        "typing_skill": true,
        "compliance_skill": false
    });

    const [type, setType] = useState(null);
    //Technical skills
    const [technicalSkillsObjArray, setTechnicalSkillsObjArray] = useState();
    // const [codingSimulationsArray, setCodingSimulationsArray] = useState(false);
    // const [codingSkillsList, setCodingSkillsList] = useState([]);
    //Aptitude
    const [aptitudeSkillsArray, setAptitudeSkillsArray] = useState();
    //Complience
    const [complianceSkillsArray, setComplianceSkillsArray] = useState();
    //Behavioral skills
    const [Behavioral_info, setBehavioral_info] = useState({
        behavioral_questions: [],
    });
    const [skillsArray, setSkillsArray] = useState([]);
    const [numberOfQuestion, setNumberOfQuestion] = useState(27);
    const [behavioral_skills_proficiency, setBehavioralSkillsProficiency] = useState('advanced');
    //Video questions
    const [questions, setQuestions] = useState();
    //Writing skills
    const [writingQuestions, setwritingQuestions] = useState();
    //Additional Questions
    const [inputList, setInputList] = useState([{ additional_q: "", mandatory: false }]);
    const [timer, setTimer] = useState(180);
    const [assessmentQ, setAssessmentQ] = useState("yes");
    const [governmentIssuedId, setGovernmentIssuedId] = useState("no");
    const [selectionCutoff, setSelectionCutoff] = useState(null);
    const [rejectionCutoff, setRejectionCutoff] = useState(null);
    const [proctoringCutoff, setProctoringCutoff] = useState(null);
    //Communicate
    const [email, setEmail] = useState('');
    const [subject, setSubject] = useState('');
    const [multilingual, setMultilingual] = useState([]);
    const [forProgram, setForProgram] = useState();
    const [industry, setIndustry] = useState('');
    const [servicedCountries, setServicedCountries] = useState([]);
    const [minExperience, setMinExperience] = useState('');
    const [maxExperience, setMaxExperience] = useState('');
    const [roleType, setRoleType] = useState('');
    const [CEFR, setCEFR] = useState(false);
    const [assessmentID, setAssessmentID] = useState();
    const [typingSkill, setTypingSkill] = useState(false);
    const [uploadOption, setUploadOption] = useState('paste');
    const [htmlEmail, setHtmlEmail] = useState('');

    //Edy Preview
    const [showPreview, setShowPreview] = useState();

    //Proctoring
    const [IsProctoringSet, setIsProctoringSet] = useState(false);
    const [isTroubleshootModalVisible, setIsTroubleshootModalVisible] = useState(false);
    const clearGlobalState = () => {
        setReferenceNumber('');
        setTitle('');
        setAssessmentID();
        setOrganization('');
        setDate('');
        setJD('');
        setProctoring(false);
        setInterviewMode('video');
        setOrganizationLogo(null);
        setSelectedDeadline(null);
        setCustomHour('');
        setShowCustomInput(false);
        setCreated('');
        setScale1('');
        setScale2('');
        setScale3('');
        setScale4('');
        setScale5('');
        setScale6('');
        setScale7('');
        setCheckedSkills({});
        setSectionTimer({ technical_skill_question: 30, aptitude_skill_question: 30, behavioral_questions: 30, communication_questions: 30, written_skills: 30, additional_question: 30 });
        setReportingRequired('');
        setSwitchNavigate({
            "technical_skill": true,
            "aptitude_skill": true,
            "behavioral_skill": true,
            "communication_skill": true,
            "writing_skill": true,
            "relevant_experience": true,
            "typing_skill": true,
            "compliance_skill": false,
        });
        setSkillsArray([]);
        setTechnicalSkillsObjArray();
        // setCodingSimulationsArray();
        setAptitudeSkillsArray();
        setComplianceSkillsArray();
        // setCodingSkillsList([]);
        setBehavioral_info({ behavioral_questions: [], })
        setNumberOfQuestion();
        setBehavioralSkillsProficiency();
        setQuestions();
        setwritingQuestions();
        setEmail('');
        setSubject('');
        setInputList([{ additional_q: "", mandatory: false }]);
        setMultilingual([]);
        setForProgram();
        setIndustry('');
        setServicedCountries([]);
        setMinExperience('');
        setMaxExperience('');
        setRoleType('');
        setCEFR(false);
        setSelectedFile(null);
        setUploadOption("paste");
        setTimer(180);
        setAssessmentQ('yes');
        setGovernmentIssuedId('no');
        setSelectionCutoff(null);
        setRejectionCutoff(null);
        setProctoringCutoff(null);
        setHtmlEmail('');
        setIsProctoringSet(false);
        setIsTroubleshootModalVisible(false);
        // Clear localStorage for wizard data to ensure new assessments start fresh
        localStorage.removeItem('sessionInstruction');
        localStorage.removeItem('technicalSkillsData');
        localStorage.removeItem('additionalQuestions');
    };
    let value = {
        //Timer
        seconds, setSeconds,
        minutes, setMinutes,
        showTimer, setShowTimer,
        startT, setStartT,
        stopT, setStopT,
        trackMins, setTrackMins,
        //Assessment
        title, setTitle,
        assessmentID, setAssessmentID,
        referenceNumber, setReferenceNumber,
        organization, setOrganization,
        programName, setProgramName,
        date, setDate,
        selectedDeadline, setSelectedDeadline,
        customHour, setCustomHour,
        showCustomInput, setShowCustomInput,
        JD, setJD,
        proctoring, setProctoring,
        interviewMode, setInterviewMode,
        organizationLogo, setOrganizationLogo,
        negativeMarking, setNegativeMarking,
        created, setCreated,
        //weightage
        scale1, setScale1,
        scale2, setScale2,
        scale3, setScale3,
        scale4, setScale4,
        scale5, setScale5,
        scale6, setScale6,
        scale7, setScale7,
        checkedSkills, setCheckedSkills,
        reportingRequired, setReportingRequired,
        timerLevel, setTimerLevel,
        sectionTimer, setSectionTimer,
        // codingSimulationRequired, setCodingSimulation,
        switchNavigate, setSwitchNavigate,
        //Technical skills
        technicalSkillsObjArray, setTechnicalSkillsObjArray,
        // codingSimulationsArray, setCodingSimulationsArray,
        // codingSkillsList, setCodingSkillsList,
        //Aptitude
        aptitudeSkillsArray, setAptitudeSkillsArray,
        //Compliances
        complianceSkillsArray, setComplianceSkillsArray,
        //Behavioral skills
        Behavioral_info, setBehavioral_info,
        skillsArray, setSkillsArray,
        numberOfQuestion, setNumberOfQuestion,
        behavioral_skills_proficiency, setBehavioralSkillsProficiency,
        //Video Questions
        questions, setQuestions,
        //Writing skills
        writingQuestions, setwritingQuestions,
        //Additional Questions
        inputList, setInputList,
        timer, setTimer,
        assessmentQ, setAssessmentQ,
        governmentIssuedId, setGovernmentIssuedId,
        selectionCutoff, setSelectionCutoff,
        rejectionCutoff, setRejectionCutoff,
        proctoringCutoff, setProctoringCutoff,
        //Communicate
        email, setEmail,
        subject, setSubject,
        htmlEmail, setHtmlEmail,
        //To clear state 
        clearGlobalState,
        collapse, setCollapse,

        //Permissions List state
        createUserP, setCreateUserP,
        createRoleP, setCreateRoleP,
        assignRoleP, setAssignRoleP,
        createAssessmentP, setCreateAssessmentP,
        reassignAssessmentP, setReassignAssessmentP,
        viewAssessmentP, setViewAssessmentP,
        sendMessagesP, setSendMessagesP,
        addCandidateP, setAddCandidateP,
        extendDateP, setExtendDateP,
        removePermissionP, setRemovePermissionP,
        removeUserP, setRemoveUserP,
        userPerformanceMenuP, setUserPerformanceMenuP,
        functionalTrainingMenuP, setFunctionalTrainingMenuP,
        dashboardRedirect, setDashboardRedirect,
        developmentDashboardP, setDevelopmentDashboardP,
        type, setType,
        multilingual, setMultilingual,
        forProgram, setForProgram,
        industry, setIndustry,
        servicedCountries, setServicedCountries,
        minExperience, setMinExperience,
        maxExperience, setMaxExperience,
        roleType, setRoleType,
        CEFR, setCEFR,
        typingSkill, setTypingSkill,
        selectedFile, setSelectedFile,
        uploadOption, setUploadOption,
        //Edy
        showPreview, setShowPreview,
        //Proctoring
        IsProctoringSet, setIsProctoringSet,
        isTroubleshootModalVisible, setIsTroubleshootModalVisible
    }
    // useEffect(() => {
    //     const handleBeforeUnload = (event) => {
    //         localStorage.setItem('appState', JSON.stringify(value));
    //     };
    //     window.addEventListener('beforeunload', handleBeforeUnload);
    //     return () => {
    //         window.removeEventListener('beforeunload', handleBeforeUnload);
    //     };
    // }, [value]);
    // useEffect(() => {
    //     let contextDATA = JSON.parse(localStorage.getItem('appState'));
    //     value = { ...value, ...contextDATA };
    //     console.log(value);
    //     setForceRender(!forceRender);
    // }, []);
    return (
        <>
            <GlobalStorageContext.Provider value={value}>
                {children}
            </GlobalStorageContext.Provider>
        </>
    )
}
//getting global state from which various components will get the data
export const GlobalState = () => {
    return useContext(GlobalStorageContext);
}
export default GlobalStorageContext;
