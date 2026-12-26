import {createAsyncThunk} from '@reduxjs/toolkit';
import {issueCard} from './api';

export const applyCard = createAsyncThunk('card/apply', issueCard);
