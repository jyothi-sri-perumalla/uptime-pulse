const router = require('express').Router();
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { createMonitorSchema, updateMonitorSchema } = require('../utils/schemas');
const ctrl = require('../controllers/monitor.controller');

router.use(requireAuth); // every monitor route needs a logged-in user

router.get('/', ctrl.list);
router.post('/', validate(createMonitorSchema), ctrl.create);
router.get('/:id', ctrl.get);
router.patch('/:id', validate(updateMonitorSchema), ctrl.update);
router.delete('/:id', ctrl.remove);
router.get('/:id/checks', ctrl.checks);
router.get('/:id/stats', ctrl.stats);
router.post('/:id/check', ctrl.checkNow);

module.exports = router;
