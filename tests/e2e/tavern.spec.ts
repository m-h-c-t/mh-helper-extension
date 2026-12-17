import { ApiService } from '@scripts/services/api.service';

describe('Ryonn\'s Tavern', () => {
    it('submits uncaught map mice securely', async () => {
        const originalQuest = user.quests.QuestRelicHunter;
        user.quests.QuestRelicHunter = {default_map_id: 123, maps: []};
        const send = vi.spyOn(ApiService.prototype, 'send').mockResolvedValue({
            treasure_map: {
                map_class: 'treasure',
                goals: {mouse: [{unique_id: 1, name: 'First Mouse'}, {unique_id: 2, name: 'Caught Mouse'}, {unique_id: 3, name: 'Last Mouse'}]},
                hunters: [{completed_goal_ids: {mouse: [2]}}],
            },
        });
        const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {});

        try {
            window.dispatchEvent(new MessageEvent('message', {data: {mhct_message: 'ryonn'}}));
            await vi.waitFor(() => expect(submit).toHaveBeenCalledOnce());

            const form = submit.mock.instances[0];
            expect(form.action).toBe('https://dbgames.info/mousehunt/tavern');
            expect(form.method.toLowerCase()).toBe('get');
            expect(form.target).toBe('_blank');
            expect(form.querySelector('input[name="q"]')?.value).toBe('First Mouse;Last Mouse');
        } finally {
            send.mockRestore();
            submit.mockRestore();
            user.quests.QuestRelicHunter = originalQuest;
        }
    });
});
