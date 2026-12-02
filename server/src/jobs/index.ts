import Agenda from 'agenda';
import allDefinitions from './definitions';

const connectionOpts = {
    db: { address: process.env.MONGO_URI!, collection: 'agendaJobs' },
};

const agenda = new Agenda(connectionOpts);

agenda
    .on('ready', () => console.log('Agenda started!'))
    .on('error', (error) => console.log('Agenda connection error!', error));

allDefinitions(agenda);

export default agenda;
