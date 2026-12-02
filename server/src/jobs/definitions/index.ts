import Agenda from 'agenda';
import statisticDefinitions from './statisticDefinitions';

const definitions = [
    statisticDefinitions
];

const allDefinitions = (agenda: Agenda) => {
    definitions.forEach((definition) => definition(agenda));
};

export default allDefinitions;
