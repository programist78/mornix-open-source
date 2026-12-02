import Agenda from 'agenda';
import {
    sendDailyStatistic,
    sendWeeklyStatistic
} from '../../utils';

const statisticDefinitions = (agenda: Agenda) => {
    agenda.define('sendWeeklyStatistic', async () => {
        try {
            await sendWeeklyStatistic();
        } catch (err) {
            console.error(err);
        }
    });

    agenda.define('sendDailyStatistic', async () => {
        try {
            await sendDailyStatistic();
        } catch (err) {
            console.error(err);
        }
    });
};

export default statisticDefinitions;
