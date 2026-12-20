import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ReadingForm from '../components/ReadingForm.jsx';

const PAST_DATE = '2020-10-15';

function setup(props = {}) {
  const onSubmit = vi.fn().mockResolvedValue(undefined);
  const user = userEvent.setup();
  render(<ReadingForm defaultDate={PAST_DATE} onSubmit={onSubmit} {...props} />);
  return { user, onSubmit };
}

const valueInput = () => screen.getByLabelText(/glucose value/i);
const submitButton = () => screen.getByRole('button', { name: /add reading/i });

describe('ReadingForm', () => {
  it('asks for a value when it is left empty', async () => {
    const { user, onSubmit } = setup();
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Please enter a glucose value.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each(['39', '601', '120.5'])('rejects %s as out of range', async (bad) => {
    const { user, onSubmit } = setup();
    await user.type(valueInput(), bad);
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Value must be between 40 and 600 mg/dl.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a date in the future', async () => {
    const { user, onSubmit } = setup({ defaultDate: '2999-01-01' });
    await user.type(valueInput(), '120');
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Date cannot be in the future.');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid data with the chosen slot and a numeric value, then clears the value', async () => {
    const { user, onSubmit } = setup();
    await user.selectOptions(screen.getByLabelText(/time slot/i), 'after_lunch');
    await user.type(valueInput(), '142');
    await user.click(submitButton());

    expect(onSubmit).toHaveBeenCalledWith({ date: PAST_DATE, slot: 'after_lunch', value: 142 });
    await waitFor(() => expect(valueInput()).toHaveValue(null)); // cleared, ready for the next reading
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the error message sent back by the server', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('You already have an After lunch reading for this date.'));
    const { user } = setup({ onSubmit });
    await user.type(valueInput(), '150');
    await user.click(submitButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have an After lunch reading for this date.'
    );
  });

  it('pre-fills the form when editing', () => {
    const reading = { id: 1, date: PAST_DATE, slot: 'after_dinner', value: 133 };
    setup({ reading });
    expect(valueInput()).toHaveValue(133);
    expect(screen.getByLabelText(/time slot/i)).toHaveValue('after_dinner');
    expect(screen.getByRole('button', { name: /save changes/i })).toBeInTheDocument();
  });
});
